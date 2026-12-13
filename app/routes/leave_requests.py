from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.csrf import require_csrf
from app.core.dependencies import get_current_user, require_admin_mfa
from app.database import get_db
from app.models import User
from app.schemas.admin import LeaveRequestCreate, LeaveRequestDecision
from app.services.admin import AdminConflict, AdminNotFound
from app.services.leave_requests import (
    cancel_leave_request,
    create_leave_request,
    decide_leave_request,
    list_leave_requests,
)


router = APIRouter(dependencies=[Depends(require_csrf)])


@router.get("/leave-requests")
def read_leave_requests(
    request_status: Literal["pending", "approved", "rejected", "cancelled"] | None = Query(default=None, alias="status"),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    rows = list_leave_requests(session, current_user, request_status)
    return {"requests": rows, "items": rows}


@router.post("/leave-requests", status_code=status.HTTP_201_CREATED)
def submit_leave_request(
    payload: LeaveRequestCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    try:
        return create_leave_request(session, current_user, payload.date, payload.reason)
    except AdminNotFound as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from error
    except AdminConflict as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error


@router.post("/leave-requests/{request_id}/decision")
def decide_request(
    request_id: int,
    payload: LeaveRequestDecision,
    current_user: User = Depends(get_current_user),
    _: User = Depends(require_admin_mfa),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    try:
        return decide_leave_request(
            session,
            request_id,
            current_user,
            payload.decision,
            payload.reason,
        )
    except LookupError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except AdminConflict as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error


@router.delete("/leave-requests/{request_id}", status_code=status.HTTP_204_NO_CONTENT)
def withdraw_request(
    request_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> None:
    try:
        cancel_leave_request(session, request_id, current_user)
    except LookupError as error:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(error)) from error
    except AdminConflict as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error
