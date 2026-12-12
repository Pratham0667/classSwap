from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.authorization import can_access_absence
from backend.app.core.csrf import require_csrf
from backend.app.core.dependencies import (
    get_current_user,
    require_acting_admin,
    require_record_writer,
)
from backend.app.database import get_db
from backend.app.models import (
    Absence,
    AuditLog,
    Substitution,
    User,
)
from backend.app.schemas.substitution import (
    EscalatedAbsenceRead,
    ExpireOverdueRead,
    ExpireOverdueResult,
    FreeRoomRead,
    InboxItemRead,
    SubstitutionActionRead,
    SubstitutionCreate,
    SubstitutionRead,
    SubstitutionRespond,
)
from backend.app.services.admin import get_acting_admin
from backend.app.services.substitution import (
    SubstitutionConflict,
    SubstitutionForbidden,
    SubstitutionNotFound,
    create_substitution,
    escalate_absence,
    expire_overdue_substitutions,
    find_free_rooms,
    get_inbox,
    respond_to_substitution,
)


router = APIRouter(dependencies=[Depends(require_csrf)], tags=["Substitutions"])


@router.post("/substitutions", response_model=SubstitutionRead)
def request_substitute(
    payload: SubstitutionCreate,
    current_user: User = Depends(require_record_writer),
    session: Session = Depends(get_db),
) -> Substitution:
    try:
        return create_substitution(
            session,
            payload.absence_id,
            payload.substitute_id,
            current_user.id,
        )
    except SubstitutionNotFound as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except SubstitutionForbidden as error:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(error)) from error
    except SubstitutionConflict as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error


@router.patch("/substitutions/{substitution_id}", response_model=SubstitutionActionRead)
def respond_to_request(
    substitution_id: int,
    payload: SubstitutionRespond,
    current_user: User = Depends(require_record_writer),
    session: Session = Depends(get_db),
) -> SubstitutionActionRead:
    try:
        substitution, next_request = respond_to_substitution(
            session,
            substitution_id,
            current_user.id,
            payload.status,
        )
    except SubstitutionNotFound as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except SubstitutionForbidden as error:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(error)) from error
    except SubstitutionConflict as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error
    return SubstitutionActionRead(
        substitution=SubstitutionRead.model_validate(substitution),
        next_request=(
            SubstitutionRead.model_validate(next_request) if next_request is not None else None
        ),
    )


@router.get("/substitutions/inbox", response_model=list[InboxItemRead])
def read_inbox(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> list[InboxItemRead]:
    return [InboxItemRead.model_validate(item) for item in get_inbox(session, current_user.id)]


@router.get("/rooms/free", response_model=list[FreeRoomRead])
def read_free_rooms(
    absence_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> list[FreeRoomRead]:
    try:
        absence = session.get(Absence, absence_id)
        owner = session.get(User, absence.faculty_id) if absence is not None else None
        if absence is None or not can_access_absence(current_user, absence, owner):
            raise SubstitutionNotFound("Absence not found.")
        return [
            FreeRoomRead.model_validate(room)
            for room in find_free_rooms(session, absence_id)
        ]
    except SubstitutionNotFound as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except SubstitutionConflict as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error


@router.post(
    "/substitutions/expire-overdue",
    response_model=ExpireOverdueRead,
    dependencies=[Depends(require_acting_admin("substitutions"))],
)
def expire_overdue(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> ExpireOverdueRead:
    """Expire all pending substitutions past the configured timeout.

    For each expired substitution, offers the next eligible candidate. If no more
    candidates are available, escalates the absence to the department acting admin.
    Intended to be called periodically by an external scheduler/cron job.
    """
    results = expire_overdue_substitutions(session)
    return ExpireOverdueRead(
        results=[
            ExpireOverdueResult(
                substitution_id=row["substitution_id"],
                absence_id=row["absence_id"],
                next_request_id=row["next_request_id"],
                escalated_to=row["escalated_to"],
            )
            for row in results
        ]
    )


@router.get(
    "/absences/escalated",
    response_model=list[EscalatedAbsenceRead],
    dependencies=[Depends(require_acting_admin("substitutions"))],
)
def read_escalated_absences(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> list[EscalatedAbsenceRead]:
    """List absences that have been escalated to the acting admin.

    Returns absences with an 'absence.escalated' audit entry but no active
    (pending or accepted) substitution.
    """
    escalated_absence_ids = set(
        session.scalars(
            select(AuditLog.target).where(AuditLog.action == "absence.escalated")
        )
    )
    absence_ids: list[int] = []
    for target in escalated_absence_ids:
        # target format: "absence:<id> ..."
        prefix = "absence:"
        if target.startswith(prefix):
            try:
                absence_ids.append(int(target[len(prefix):].split()[0]))
            except (ValueError, IndexError):
                continue

    if not absence_ids:
        return []

    rows = session.execute(
        select(Absence, User)
        .join(User, User.id == Absence.faculty_id)
        .where(Absence.id.in_(absence_ids))
        .order_by(Absence.date, Absence.period_no)
    )

    results: list[EscalatedAbsenceRead] = []
    for absence, faculty in rows:
        # Find the most recent escalation audit entry for this absence.
        escalation_entry = session.scalar(
            select(AuditLog)
            .where(
                AuditLog.action == "absence.escalated",
                AuditLog.target.like("absence:%d %%" % absence.id),
            )
            .order_by(AuditLog.id.desc())
            .limit(1)
        )
        if escalation_entry is None:
            continue

        # Parse acting admin email and position from the target string.
        # target format: "absence:<id> acting_admin:<id> position:<pos>"
        parts = escalation_entry.target.split()
        acting_admin_id = None
        position = None
        for part in parts:
            if part.startswith("acting_admin:"):
                acting_admin_id = int(part.split(":")[1])
            elif part.startswith("position:"):
                position = part.split(":", 1)[1]

        escalated_to = ""
        escalated_position = position or ""
        if acting_admin_id is not None:
            acting_admin_user = session.get(User, acting_admin_id)
            if acting_admin_user is not None:
                escalated_to = acting_admin_user.email

        results.append(
            EscalatedAbsenceRead(
                absence_id=absence.id,
                absent_faculty=faculty.name,
                department=faculty.department,
                date=absence.date,
                period_no=absence.period_no,
                escalated_to=escalated_to,
                escalated_position=escalated_position,
            )
        )

    return results
