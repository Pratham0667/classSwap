from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.core.authorization import can_access_absence
from backend.app.core.csrf import require_csrf
from backend.app.core.dependencies import get_current_user
from backend.app.database import get_db
from backend.app.models import Absence, Substitution, User
from backend.app.schemas.substitution import (
    FreeRoomRead,
    InboxItemRead,
    SubstitutionActionRead,
    SubstitutionCreate,
    SubstitutionRead,
    SubstitutionRespond,
)
from backend.app.services.substitution import (
    SubstitutionConflict,
    SubstitutionForbidden,
    SubstitutionNotFound,
    create_substitution,
    find_free_rooms,
    get_inbox,
    respond_to_substitution,
)


router = APIRouter(dependencies=[Depends(require_csrf)])


@router.post("/substitutions", response_model=SubstitutionRead)
def request_substitute(
    payload: SubstitutionCreate,
    current_user: User = Depends(get_current_user),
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
    current_user: User = Depends(get_current_user),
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
