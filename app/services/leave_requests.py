from datetime import date, datetime, timezone

from sqlalchemy import and_, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import append_audit
from app.models import Absence, Leave, LeaveRequest, Notification, User
from app.services.admin import (
    AdminConflict,
    AdminNotFound,
    _record_whole_day_leave,
    get_acting_admin,
    read_admin_chain,
)
from app.services.substitution import auto_request_for_hod_absence


def _assigned_approver(session: Session, requester: User) -> User:
    today = date.today()
    chain = read_admin_chain(session, requester.department)
    on_leave = set(session.scalars(
        select(Leave.user_id).where(
            Leave.date == today,
            Leave.user_id.in_(user.id for _, user in chain),
        )
    )) if chain else set()
    eligible_roles = {"faculty", "hod", "dean", "super_admin"}
    try:
        acting_admin, _ = get_acting_admin(session, requester.department, today)
    except AdminNotFound:
        acting_admin = None
    if (
        acting_admin is not None
        and acting_admin.id != requester.id
        and acting_admin.role in eligible_roles
    ):
        return acting_admin

    for _, candidate in chain:
        if (
            candidate.id != requester.id
            and candidate.id not in on_leave
            and candidate.role in eligible_roles
        ):
            return candidate

    fallback = session.scalar(
        select(User).where(User.role == "super_admin", User.id != requester.id).order_by(User.id).limit(1)
    )
    if fallback is None:
        raise AdminNotFound("No eligible leave approver is configured for this department.")
    return fallback


def _row(session: Session, request: LeaveRequest, current_user_id: int | None = None) -> dict[str, object]:
    requester = session.get(User, request.requester_id)
    approver = session.get(User, request.approver_id)
    absence_count = 0
    if request.status == "approved":
        absence_count = int(session.scalar(
            select(func.count(Absence.id)).where(
                Absence.faculty_id == request.requester_id,
                Absence.date == request.date,
            )
        ) or 0)
    return {
        "id": request.id,
        "request_id": request.id,
        "requester_id": request.requester_id,
        "requester_name": requester.name if requester else None,
        "department": requester.department if requester else None,
        "approver_id": request.approver_id,
        "approver_name": approver.name if approver else None,
        "date": request.date.isoformat(),
        "reason": request.reason,
        "status": request.status,
        "decision_reason": request.decision_reason,
        "created_at": request.created_at.isoformat() if request.created_at else None,
        "decided_at": request.decided_at.isoformat() if request.decided_at else None,
        "absences_created": absence_count,
        "can_decide": current_user_id == request.approver_id and request.status == "pending",
        "can_cancel": current_user_id == request.requester_id and request.status == "pending",
    }


def list_leave_requests(session: Session, current_user: User, status: str | None = None) -> list[dict[str, object]]:
    statement = select(LeaveRequest).join(User, User.id == LeaveRequest.requester_id)
    visible_to_user = (
        (LeaveRequest.requester_id == current_user.id)
        | (LeaveRequest.approver_id == current_user.id)
    )
    if current_user.role == "hod":
        visible_to_user = visible_to_user | and_(
            User.department == current_user.department,
            LeaveRequest.requester_id != current_user.id,
        )
    statement = statement.where(visible_to_user)
    if status:
        statement = statement.where(LeaveRequest.status == status)
    requests = session.scalars(statement.order_by(LeaveRequest.created_at.desc(), LeaveRequest.id.desc()))
    return [_row(session, request, current_user.id) for request in requests]


def create_leave_request(
    session: Session,
    requester: User,
    leave_date: date,
    reason: str,
) -> dict[str, object]:
    if requester.role not in {"faculty", "hod", "dean", "super_admin"}:
        raise AdminConflict("Only faculty and administrators can request leave.")
    if leave_date < date.today() and requester.role != "super_admin":
        raise AdminConflict("Past leave cannot be requested.")
    if leave_date.weekday() == 6:
        raise AdminConflict("Whole-day leave cannot be requested on Sunday.")
    normalized_reason = reason.strip()
    if not normalized_reason:
        raise AdminConflict("Please provide a reason for the leave.")
    if session.get(Leave, (requester.id, leave_date)) is not None:
        raise AdminConflict("Leave is already approved for this date.")
    if session.scalar(select(LeaveRequest.id).where(
        LeaveRequest.requester_id == requester.id,
        LeaveRequest.date == leave_date,
        LeaveRequest.status == "pending",
    )):
        raise AdminConflict("A leave request is already pending for this date.")
    if session.scalar(select(Absence.id).where(
        Absence.faculty_id == requester.id,
        Absence.date == leave_date,
    ).limit(1)):
        raise AdminConflict("An absence is already recorded for this date.")

    approver = _assigned_approver(session, requester)
    request = LeaveRequest(
        requester_id=requester.id,
        approver_id=approver.id,
        date=leave_date,
        reason=normalized_reason,
        status="pending",
    )
    session.add(request)
    session.flush()
    session.add(Notification(
        user_id=approver.id,
        title="Leave request needs your decision",
        message=f"{requester.name} requested leave for {leave_date.isoformat()}.",
        type="leave_request",
        link="/leave?tab=approvals",
    ))
    append_audit(session, requester, "leave.requested", f"leave_request:{request.id} date:{leave_date.isoformat()} approver:{approver.id}")
    try:
        session.commit()
    except IntegrityError as error:
        session.rollback()
        raise AdminConflict("A pending leave request already exists for this date.") from error
    session.refresh(request)
    return _row(session, request, requester.id)


def decide_leave_request(
    session: Session,
    request_id: int,
    approver: User,
    decision: str,
    reason: str | None = None,
) -> dict[str, object]:
    request = session.scalar(
        select(LeaveRequest).where(LeaveRequest.id == request_id).with_for_update()
    )
    if request is None or request.approver_id != approver.id:
        raise LookupError("Leave request not found.")
    if request.status != "pending":
        raise AdminConflict("This leave request has already been decided.")
    normalized_reason = (reason or "").strip()
    if decision == "rejected" and not normalized_reason:
        raise AdminConflict("A reason is required when rejecting a leave request.")

    requester = session.get(User, request.requester_id)
    if requester is None:
        raise LookupError("Leave requester not found.")
    try:
        with session.begin_nested():
            if decision == "approved":
                _record_whole_day_leave(session, requester, request.date, request.reason)
            request.status = decision
            request.decision_reason = normalized_reason or None
            request.decided_at = datetime.now(timezone.utc)
            verb = "approved" if decision == "approved" else "rejected"
            session.add(Notification(
                user_id=requester.id,
                title=f"Leave request {verb}",
                message=(
                    f"Your leave request for {request.date.isoformat()} was {verb} by {approver.name}."
                    + (f" Reason: {normalized_reason}" if normalized_reason else "")
                ),
                type="leave_decision",
                link="/leave?tab=history",
            ))
            append_audit(session, approver, f"leave.{verb}", f"leave_request:{request.id} requester:{requester.id} date:{request.date.isoformat()}")
        session.commit()
    except IntegrityError as error:
        session.rollback()
        raise AdminConflict("The leave date conflicts with an existing leave or absence.") from error
    session.refresh(request)
    if decision == "approved" and requester.role == "hod":
        for absence in session.scalars(select(Absence).where(
            Absence.faculty_id == requester.id,
            Absence.date == request.date,
        )):
            auto_request_for_hod_absence(session, absence)
    return _row(session, request, approver.id)


def cancel_leave_request(session: Session, request_id: int, requester: User) -> None:
    request = session.scalar(
        select(LeaveRequest).where(LeaveRequest.id == request_id).with_for_update()
    )
    if request is None or request.requester_id != requester.id:
        raise LookupError("Leave request not found.")
    if request.status != "pending":
        raise AdminConflict("Only pending leave requests can be cancelled.")
    request.status = "cancelled"
    request.decided_at = datetime.now(timezone.utc)
    approver = session.get(User, request.approver_id)
    if approver:
        session.add(Notification(
            user_id=approver.id,
            title="Leave request cancelled",
            message=f"{requester.name} cancelled the leave request for {request.date.isoformat()}.",
            type="leave_request",
            link="/leave?tab=approvals",
        ))
    append_audit(session, requester, "leave.cancelled_request", f"leave_request:{request.id}")
    session.commit()
