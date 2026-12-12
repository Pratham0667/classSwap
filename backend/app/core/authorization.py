
from backend.app.models import Absence, Substitution, User


ROLE_FACULTY = "faculty"
ROLE_HOD = "hod"
ROLE_SUPER_ADMIN = "super_admin"
ROLE_DEAN = "dean"
ROLE_STUDENT = "student"

ASSIGNED_ROLES = (
    ROLE_FACULTY,
    ROLE_HOD,
    ROLE_SUPER_ADMIN,
    ROLE_DEAN,
    ROLE_STUDENT,
)

# College-level administrators have unrestricted institutional access.
COLLEGE_ADMIN_ROLES = frozenset({
    ROLE_SUPER_ADMIN,
    ROLE_DEAN,
})

# Retained as an alias for existing code that imports this constant.
COLLEGE_READER_ROLES = COLLEGE_ADMIN_ROLES

# Roles permitted to modify institutional records.
RECORD_WRITER_ROLES = frozenset({
    ROLE_FACULTY,
    ROLE_HOD,
    ROLE_SUPER_ADMIN,
    ROLE_DEAN,
})


def can_access_absence(
    actor: User,
    absence: Absence,
    owner: User | None,
) -> bool:
    if actor.role in COLLEGE_ADMIN_ROLES or actor.id == absence.faculty_id:
        return True

    return (
        owner is not None
        and actor.role == ROLE_HOD
        and actor.department == owner.department
    )


def can_access_department(actor: User, department: str) -> bool:
    return (
        actor.role in COLLEGE_ADMIN_ROLES
        or actor.department == department
    )


def can_request_substitution(actor_id: int, absence: Absence) -> bool:
    return actor_id == absence.faculty_id


def can_respond_to_substitution(
    actor_id: int,
    substitution: Substitution,
) -> bool:
    return actor_id == substitution.substitute_id


def can_act_as_admin(
    actor: User,
    acting_admin_id: int,
    permission: str,
) -> bool:
    # Dean and Super Admin have college-wide administrative authority.
    if actor.role in COLLEGE_ADMIN_ROLES:
        return True

    if actor.id != acting_admin_id:
        return False

    allowed_permissions = {
        ROLE_HOD: {
            "chain",
            "reports",
            "substitutions",
        },
        ROLE_FACULTY: {
            "reports",
            "substitutions",
        },
    }

    return permission in allowed_permissions.get(actor.role, set())


def can_import_timetable(actor: User) -> bool:
    return actor.role in COLLEGE_ADMIN_ROLES


def can_edit_admin_chain(actor: User) -> bool:
    return actor.role in COLLEGE_ADMIN_ROLES


def can_change_records(actor: User) -> bool:
    return actor.role in RECORD_WRITER_ROLES
