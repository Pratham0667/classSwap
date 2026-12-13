from datetime import date as dt_date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.csrf import require_csrf
from app.core.dependencies import get_current_user
from app.database import get_db
from app.models import (
    Absence,
    Notification,
    Room,
    Section,
    Subject,
    Substitution,
    Timetable,
    User,
)
from app.schemas.absence import AbsenceCreate
from app.services.absence import (
    AbsenceConflict,
    AbsenceSelectionError,
    mark_absence,
)
from app.services.substitution import (
    SubstitutionConflict,
    SubstitutionForbidden,
    SubstitutionNotFound,
    create_substitution,
    respond_to_substitution,
)
from app.services.suggestion import suggest_candidates
from app.services.timetable import PERIOD_TIMES


router = APIRouter(dependencies=[Depends(require_csrf)])


def _flat_timetable(session: Session, target_date: dt_date, department: str | None = None, faculty_id: int | None = None, section_id: int | None = None) -> list[dict[str, object]]:
    statement = (
        select(Timetable, Section, Subject, User, Room)
        .join(Section, Section.id == Timetable.section_id)
        .join(Subject, Subject.id == Timetable.subject_id)
        .join(User, User.id == Timetable.faculty_id)
        .join(Room, Room.id == Timetable.room_id)
        .where(Timetable.day_of_week == target_date.weekday())
    )
    if department:
        statement = statement.where(Subject.department == department)
    if faculty_id:
        statement = statement.where(Timetable.faculty_id == faculty_id)
    if section_id:
        statement = statement.where(Timetable.section_id == section_id)
    rows = []
    accepted_ids = set(session.scalars(
        select(Absence.timetable_id)
        .join(Substitution, Substitution.absence_id == Absence.id)
        .where(Substitution.date == target_date, Substitution.status.in_(("accepted", "approved")))
    ))
    for timetable, section, subject, faculty, room in session.execute(
        statement.order_by(Timetable.period_no, Section.name)
    ):
        start_time, end_time = PERIOD_TIMES[timetable.period_no]
        rows.append({
            "id": timetable.id,
            "timetable_entry_id": timetable.id,
            "date": target_date.isoformat(),
            "day": target_date.weekday() + 1,
            "period": timetable.period_no,
            "period_number": timetable.period_no,
            "start_time": start_time,
            "end_time": end_time,
            "subject_name": subject.name,
            "subject": subject.name,
            "subject_code": subject.name,
            "section_name": section.name,
            "section": section.name,
            "semester": section.semester,
            "faculty_name": faculty.name,
            "faculty": faculty.name,
            "classroom": room.name,
            "room": room.name,
            "room_number": room.name,
            "class_type": subject.kind,
            "adjustment_status": "approved" if timetable.id in accepted_ids else "master",
            "is_master": timetable.id not in accepted_ids,
            "is_approved_adjustment": timetable.id in accepted_ids,
        })
    return rows


def _department_names(session: Session) -> list[dict[str, object]]:
    departments = session.execute(
        select(Subject.department)
        .distinct()
        .order_by(Subject.department)
    ).scalars()
    names = [name for name in departments if name]
    if not names:
        names = list(session.scalars(select(User.department).distinct().order_by(User.department)))
    return [{"id": name, "name": name, "department_id": name, "department_name": name} for name in names]


@router.get("/departments")
def get_departments(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    all_departments = _department_names(session)
    if current_user.role == "super_admin" or current_user.role == "dean":
        authorized = all_departments
    else:
        authorized = [item for item in all_departments if item["id"] == current_user.department]
    return {"departments": authorized}


@router.post("/departments/select")
def select_department(
    payload: dict,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    department_id = payload.get("department_id")
    if not department_id:
        raise HTTPException(status_code=422, detail="department_id is required.")
    departments = _department_names(session)
    match = next((item for item in departments if str(item["id"]) == str(department_id)), None)
    if match is None:
        raise HTTPException(status_code=404, detail="Department not found.")
    if current_user.role not in {"super_admin", "dean"} and str(match["id"]) != current_user.department:
        raise HTTPException(status_code=403, detail="You are not authorized to select this department.")
    return {"department": match}


@router.post("/absences/emergency")
def create_emergency_absence(
    payload: AbsenceCreate,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> list[dict[str, object]]:
    periods = payload.periods
    if periods is None:
        periods = list(session.scalars(
            select(Timetable.period_no)
            .where(
                Timetable.faculty_id == current_user.id,
                Timetable.day_of_week == payload.date.weekday(),
            )
            .distinct()
            .order_by(Timetable.period_no)
        ))
    try:
        absences = mark_absence(
            session,
            current_user,
            payload.date,
            periods or [],
            payload.reason,
        )
    except AbsenceSelectionError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    except AbsenceConflict as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return [
        {
            "id": absence.id,
            "timetable_id": absence.timetable_id,
            "faculty_id": absence.faculty_id,
            "date": absence.date.isoformat(),
            "period_no": absence.period_no,
            "reason": absence.reason,
            "status": "pending",
        }
        for absence in absences
    ]


def _absence_status(session: Session, absence: Absence) -> str:
    substitutions = list(session.scalars(
        select(Substitution).where(Substitution.absence_id == absence.id)
    ))
    if any(row.status == "approved" for row in substitutions):
        return "approved"
    if any(row.status == "accepted" for row in substitutions):
        return "awaiting_substitute"
    if any(row.status == "pending" for row in substitutions):
        return "pending"
    return "unassigned"


@router.get("/absences/mine")
@router.get("/faculty/affected-classes")
def get_my_absences(
    date: dt_date | None = Query(default=None),
    status: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    statement = select(Absence).where(Absence.faculty_id == current_user.id)
    if date:
        statement = statement.where(Absence.date == date)
    statement = statement.order_by(Absence.date.desc(), Absence.period_no)
    rows = []
    for absence in session.scalars(statement):
        absence_status = _absence_status(session, absence)
        if status and absence_status != status:
            continue
        timetable = session.get(Timetable, absence.timetable_id)
        subject = session.get(Subject, timetable.subject_id) if timetable else None
        section = session.get(Section, timetable.section_id) if timetable else None
        room = session.get(Room, timetable.room_id) if timetable else None
        rows.append({
            "id": absence.id,
            "date": absence.date.isoformat(),
            "period": absence.period_no,
            "period_number": absence.period_no,
            "reason": absence.reason,
            "status": absence_status,
            "subject_name": subject.name if subject else None,
            "section_name": section.name if section else None,
            "room": room.name if room else None,
        })
    return {"absences": rows, "affected_classes": rows}


@router.get("/absences/affected-classes")
def get_affected_classes(
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    statement = select(Absence).where(Absence.faculty_id == current_user.id)
    if date:
        statement = statement.where(Absence.date == date)
    rows = []
    for absence in session.scalars(statement.order_by(Absence.date, Absence.period_no)):
        timetable = session.get(Timetable, absence.timetable_id)
        if not timetable:
            continue
        subject = session.get(Subject, timetable.subject_id)
        section = session.get(Section, timetable.section_id)
        room = session.get(Room, timetable.room_id)
        rows.append({
            "id": absence.id,
            "date": absence.date.isoformat(),
            "period": absence.period_no,
            "subject_name": subject.name if subject else None,
            "section_name": section.name if section else None,
            "room": room.name if room else None,
            "status": _absence_status(session, absence),
        })
    return {"affected_classes": rows, "classes": rows}


def _substitution_row(session: Session, substitution: Substitution) -> dict[str, object]:
    absence = session.get(Absence, substitution.absence_id)
    timetable = session.get(Timetable, absence.timetable_id) if absence else None
    subject = session.get(Subject, timetable.subject_id) if timetable else None
    section = session.get(Section, timetable.section_id) if timetable else None
    room = session.get(Room, substitution.room_id)
    absent_user = session.get(User, absence.faculty_id) if absence else None
    candidate = session.get(User, substitution.substitute_id)
    status_value = substitution.status
    return {
        "id": substitution.id,
        "request_id": substitution.id,
        "absence_id": substitution.absence_id,
        "status": status_value,
        "date": substitution.date.isoformat(),
        "scheduled_date": substitution.date.isoformat(),
        "period": substitution.period_no,
        "period_number": substitution.period_no,
        "subject_name": subject.name if subject else None,
        "section_name": section.name if section else None,
        "room": room.name if room else None,
        "original_faculty": absent_user.name if absent_user else None,
        "original_faculty_id": absent_user.id if absent_user else None,
        "candidate_faculty": candidate.name if candidate else None,
        "candidate_faculty_id": candidate.id if candidate else None,
        "faculty_name": candidate.name if candidate else None,
        "created_at": substitution.created_at.isoformat(),
        "responded_at": substitution.responded_at.isoformat() if substitution.responded_at else None,
    }


@router.get("/substitution-requests")
def get_substitution_requests(
    status: str | None = Query(default=None),
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    statement = select(Substitution)
    if current_user.role == "faculty":
        statement = statement.join(Absence, Absence.id == Substitution.absence_id).where(
            (Substitution.substitute_id == current_user.id)
            | (Absence.faculty_id == current_user.id)
        )
    elif current_user.role not in {"hod", "dean", "super_admin"}:
        statement = statement.where(False)
    if status:
        statement = statement.where(Substitution.status == status)
    if date:
        statement = statement.where(Substitution.date == date)
    statement = statement.order_by(Substitution.created_at.desc(), Substitution.id.desc())
    rows = [_substitution_row(session, row) for row in session.scalars(statement)]
    return {"requests": rows, "items": rows}


def _process_substitution_action(
    substitution_id: int,
    action: str,
    reason: str | None,
    current_user: User,
    session: Session,
) -> dict[str, object]:
    substitution = session.get(Substitution, substitution_id)
    if substitution is None:
        raise HTTPException(status_code=404, detail="Substitution request not found.")
    if action in {"accepted", "declined"}:
        try:
            updated, _ = respond_to_substitution(
                session,
                substitution_id,
                current_user.id,
                action,
            )
            row = _substitution_row(session, updated)
        except (SubstitutionNotFound, SubstitutionForbidden) as error:
            raise HTTPException(status_code=404, detail=str(error)) from error
        except SubstitutionConflict as error:
            raise HTTPException(status_code=409, detail=str(error)) from error
        return row
    if action not in {"approved", "rejected"}:
        raise HTTPException(status_code=422, detail="Unsupported substitution action.")
    if current_user.role not in {"hod", "dean", "super_admin"}:
        raise HTTPException(status_code=403, detail="Only an administrator may approve substitutions.")
    absence = session.get(Absence, substitution.absence_id)
    absent_user = session.get(User, absence.faculty_id) if absence else None
    if current_user.role == "hod" and absent_user is not None and absent_user.department != current_user.department:
        raise HTTPException(status_code=403, detail="This request belongs to another department.")
    if action == "approved" and substitution.status not in {"accepted", "approved"}:
        raise HTTPException(status_code=409, detail="The faculty member must accept first.")
    prior_status = substitution.status
    substitution.status = action
    substitution.responded_at = datetime.now(timezone.utc)
    if prior_status != action:
        candidate = session.get(User, substitution.substitute_id)
        verb = "approved" if action == "approved" else "rejected"
        message = f"Your substitution for {substitution.date.isoformat()}, period {substitution.period_no}, was {verb} by {current_user.name}."
        notified_users = {user.id for user in (absent_user, candidate) if user is not None}
        for user_id in notified_users:
            session.add(Notification(
                user_id=user_id,
                title=f"Substitution {verb}",
                message=message,
                type="substitution_decision",
                link="/requests/status?request_id=%d" % substitution.id,
            ))
    session.commit()
    session.refresh(substitution)
    return _substitution_row(session, substitution)


@router.post("/substitution-requests/{request_id}/accept")
def accept_request(request_id: int, payload: dict = {}, current_user: User = Depends(get_current_user), session: Session = Depends(get_db)):
    return _process_substitution_action(request_id, "accepted", None, current_user, session)


@router.post("/substitution-requests/{request_id}/decline")
def decline_request(request_id: int, payload: dict, current_user: User = Depends(get_current_user), session: Session = Depends(get_db)):
    return _process_substitution_action(request_id, "declined", payload.get("reason"), current_user, session)


@router.post("/substitution-requests/{request_id}/approve")
def approve_request(request_id: int, payload: dict = {}, current_user: User = Depends(get_current_user), session: Session = Depends(get_db)):
    return _process_substitution_action(request_id, "approved", None, current_user, session)


@router.post("/substitution-requests/{request_id}/reject")
def reject_request(request_id: int, payload: dict, current_user: User = Depends(get_current_user), session: Session = Depends(get_db)):
    return _process_substitution_action(request_id, "rejected", payload.get("reason"), current_user, session)


@router.get("/notifications")
def get_notifications(
    unread: bool | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    statement = select(Notification).where(Notification.user_id == current_user.id)
    if unread:
        statement = statement.where(Notification.is_read.is_(False))
    statement = statement.order_by(Notification.created_at.desc(), Notification.id.desc())
    rows = [{
        "id": item.id,
        "notification_id": item.id,
        "title": item.title,
        "message": item.message,
        "type": item.type,
        "link": item.link,
        "is_read": item.is_read,
        "read": item.is_read,
        "created_at": item.created_at.isoformat(),
    } for item in session.scalars(statement)]
    return {"notifications": rows, "items": rows}


@router.patch("/notifications/{notification_id}/read")
def mark_notification_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, bool]:
    notification = session.get(Notification, notification_id)
    if notification is None or notification.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notification.is_read = True
    session.commit()
    return {"success": True}


@router.patch("/notifications/read-all")
def mark_all_notifications_read(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, bool]:
    notifications = session.scalars(
        select(Notification).where(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
    )
    for notification in notifications:
        notification.is_read = True
    session.commit()
    return {"success": True}


@router.get("/timetable/data")
@router.get("/faculty/timetable")
def get_timetable_data(
    date: dt_date | None = Query(default=None),
    department_id: str | None = Query(default=None),
    section_id: int | None = Query(default=None),
    faculty_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    target = date or dt_date.today()
    department = department_id
    scoped_faculty = faculty_id
    if current_user.role == "faculty":
        department = None
        scoped_faculty = current_user.id
    elif current_user.role in {"hod", "student"}:
        department = current_user.department
    entries = _flat_timetable(
        session,
        target,
        department=department,
        faculty_id=scoped_faculty,
        section_id=section_id,
    )
    return {"entries": entries, "timetable": entries, "classes": entries}


@router.get("/student/timetable")
def get_student_timetable(
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    target = date or dt_date.today()
    entries = _flat_timetable(session, target, department=current_user.department)
    return {"entries": entries, "timetable": entries, "classes": entries}


@router.get("/student/timetable/changes")
def get_student_timetable_changes(
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    target = date or dt_date.today()
    statement = (
        select(Substitution)
        .join(Absence, Absence.id == Substitution.absence_id)
        .join(Timetable, Timetable.id == Absence.timetable_id)
        .join(Subject, Subject.id == Timetable.subject_id)
        .where(
            Substitution.status == "approved",
            Substitution.date == target,
            Subject.department == current_user.department,
        )
    )
    changes = []
    for substitution in session.scalars(statement):
        row = _substitution_row(session, substitution)
        row["status"] = "approved"
        row["adjustment_status"] = "approved"
        changes.append(row)
    return {"changes": changes, "adjustments": changes, "entries": changes}


@router.get("/faculty/dashboard")
def get_faculty_dashboard(
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    target = date or dt_date.today()
    timetable = _flat_timetable(session, target, faculty_id=current_user.id)
    pending = int(session.scalar(
        select(func.count(Substitution.id)).where(
            Substitution.substitute_id == current_user.id,
            Substitution.status == "pending",
        )
    ) or 0)
    accepted = int(session.scalar(
        select(func.count(Substitution.id)).where(
            Substitution.substitute_id == current_user.id,
            Substitution.status == "accepted",
        )
    ) or 0)
    missed = int(session.scalar(
        select(func.count(Absence.id)).where(Absence.faculty_id == current_user.id)
    ) or 0)
    return {
        "today_classes": len(timetable),
        "classes_today_count": len(timetable),
        "pending_requests": pending,
        "accepted_requests": accepted,
        "missed_hours": missed,
        "pending_missed_hours": missed,
        "pending_compensation_hours": missed,
        "compensated_hours": 0,
        "next_class": timetable[0] if timetable else None,
    }


@router.get("/faculty/missed-hours")
def get_faculty_missed_hours(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    rows = []
    for absence in session.scalars(
        select(Absence)
        .where(Absence.faculty_id == current_user.id)
        .order_by(Absence.date.desc(), Absence.period_no)
    ):
        timetable = session.get(Timetable, absence.timetable_id)
        subject = session.get(Subject, timetable.subject_id) if timetable else None
        section = session.get(Section, timetable.section_id) if timetable else None
        rows.append({
            "id": absence.id,
            "date": absence.date.isoformat(),
            "period": absence.period_no,
            "subject_name": subject.name if subject else None,
            "section_name": section.name if section else None,
            "hours": 1,
            "status": _absence_status(session, absence),
        })
    return {
        "total_missed_hours": len(rows),
        "pending_missed_hours": len([row for row in rows if row["status"] != "approved"]),
        "compensated_hours": len([row for row in rows if row["status"] == "approved"]),
        "records": rows,
        "missed_classes": rows,
    }


@router.get("/faculty/compensation")
def get_faculty_compensation(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    approved = int(session.scalar(
        select(func.count(Substitution.id))
        .join(Absence, Absence.id == Substitution.absence_id)
        .where(
            Absence.faculty_id == current_user.id,
            Substitution.status == "approved",
        )
    ) or 0)
    missed = int(session.scalar(
        select(func.count(Absence.id)).where(Absence.faculty_id == current_user.id)
    ) or 0)
    return {
        "pending_compensation_hours": max(missed - approved, 0),
        "completed_compensation_hours": approved,
        "compensated_hours": approved,
        "compensations": [],
        "adjustments": [],
        "records": [],
    }


@router.get("/hod/dashboard")
def get_hod_dashboard(
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    target = date or dt_date.today()
    faculty_count = int(session.scalar(
        select(func.count(User.id)).where(
            User.department == current_user.department,
            User.role == "faculty",
            User.teaches.is_(True),
        )
    ) or 0)
    today_absences = int(session.scalar(
        select(func.count(Absence.id))
        .join(User, User.id == Absence.faculty_id)
        .where(Absence.date == target, User.department == current_user.department)
    ) or 0)
    pending = int(session.scalar(
        select(func.count(Substitution.id))
        .join(Absence, Absence.id == Substitution.absence_id)
        .join(User, User.id == Absence.faculty_id)
        .where(Substitution.status == "pending", User.department == current_user.department)
    ) or 0)
    return {
        "total_faculty": faculty_count,
        "faculty_count": faculty_count,
        "today_absences": today_absences,
        "absence_count": today_absences,
        "pending_approvals": pending,
        "pending_requests": pending,
        "declined_requests": int(session.scalar(
            select(func.count(Substitution.id))
            .join(Absence, Absence.id == Substitution.absence_id)
            .join(User, User.id == Absence.faculty_id)
            .where(Substitution.status.in_(("declined", "rejected")), User.department == current_user.department)
        ) or 0),
        "pending_compensation_hours": today_absences,
    }


@router.get("/hod/absences")
def get_hod_absences(
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    target = date or dt_date.today()
    statement = (
        select(Absence)
        .join(User, User.id == Absence.faculty_id)
        .where(User.department == current_user.department)
    )
    if date:
        statement = statement.where(Absence.date == target)
    rows = []
    for absence in session.scalars(statement.order_by(Absence.date.desc(), Absence.period_no)):
        timetable = session.get(Timetable, absence.timetable_id)
        subject = session.get(Subject, timetable.subject_id) if timetable else None
        faculty = session.get(User, absence.faculty_id)
        rows.append({
            "id": absence.id,
            "date": absence.date.isoformat(),
            "period": absence.period_no,
            "reason": absence.reason,
            "status": _absence_status(session, absence),
            "faculty_name": faculty.name if faculty else None,
            "subject_name": subject.name if subject else None,
        })
    return {"absences": rows, "items": rows}


@router.get("/hod/alerts")
def get_hod_alerts(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    return get_notifications(current_user=current_user, session=session)


@router.get("/hod/workload")
def get_hod_workload(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    rows = []
    for faculty in session.scalars(
        select(User).where(
            User.department == current_user.department,
            User.role == "faculty",
            User.teaches.is_(True),
        ).order_by(User.name)
    ):
        assigned = int(session.scalar(
            select(func.count(Timetable.id)).where(Timetable.faculty_id == faculty.id)
        ) or 0)
        missed = int(session.scalar(
            select(func.count(Absence.id)).where(Absence.faculty_id == faculty.id)
        ) or 0)
        rows.append({
            "id": faculty.id,
            "faculty_name": faculty.name,
            "department_name": faculty.department,
            "assigned_hours": assigned,
            "missed_hours": missed,
            "pending_compensation_hours": missed,
            "compensated_hours": 0,
        })
    return {"workload": rows, "faculty": rows, "items": rows}


@router.get("/student/dashboard")
def get_student_dashboard(
    date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    target = date or dt_date.today()
    timetable = _flat_timetable(session, target, department=current_user.department)
    unread = int(session.scalar(
        select(func.count(Notification.id)).where(
            Notification.user_id == current_user.id,
            Notification.is_read.is_(False),
        )
    ) or 0)
    changes = get_student_timetable_changes(target, current_user, session)["changes"]
    next_class = timetable[0] if timetable else None
    return {
        "today_classes": len(timetable),
        "classes_today_count": len(timetable),
        "next_class": next_class,
        "next_class_subject": next_class["subject_name"] if next_class else None,
        "timetable_changes_today": len(changes),
        "approved_changes_count": len(changes),
        "unread_notifications": unread,
        "notification_count": unread,
        "department_name": current_user.department,
    }


@router.get("/dean/dashboard")
def get_dean_dashboard(
    date: dt_date | None = Query(default=None),
    department: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    target = date or dt_date.today()
    if current_user.role not in {"super_admin", "dean"}:
        raise HTTPException(status_code=403, detail="Only Dean or super-admin users may access this dashboard.")
    department_filter = department
    departments = _department_names(session)
    absence_statement = (
        select(func.count(Absence.id))
        .join(User, User.id == Absence.faculty_id)
        .where(Absence.date == target)
    )
    faculty_statement = select(func.count(User.id)).where(User.role == "faculty", User.teaches.is_(True))
    substitution_statement = select(func.count(Substitution.id))
    if department_filter:
        absence_statement = absence_statement.where(User.department == department_filter)
        faculty_statement = faculty_statement.where(User.department == department_filter)
        substitution_statement = substitution_statement.join(Absence, Absence.id == Substitution.absence_id).join(User, User.id == Absence.faculty_id).where(User.department == department_filter)
    pending_statement = select(func.count(Substitution.id)).where(Substitution.status == "pending")
    if department_filter:
        pending_statement = pending_statement.join(Absence, Absence.id == Substitution.absence_id).join(User, User.id == Absence.faculty_id).where(User.department == department_filter)
    return {
        "total_departments": len(departments),
        "department_count": len(departments),
        "total_faculty": int(session.scalar(faculty_statement) or 0),
        "today_absences": int(session.scalar(absence_statement) or 0),
        "total_substitution_requests": int(session.scalar(substitution_statement) or 0),
        "pending_requests": int(session.scalar(pending_statement) or 0),
        "pending_compensation_hours": int(session.scalar(absence_statement) or 0),
        "departments": departments,
    }


@router.get("/substitutions/suggestions")
def get_substitute_suggestions(
    absence_id: int | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    if absence_id is None:
        absences = list(session.scalars(
            select(Absence).where(
                Absence.faculty_id == current_user.id
            ).order_by(Absence.date.desc(), Absence.period_no)
        ))
    else:
        absence = session.get(Absence, absence_id)
        if absence is None:
            raise HTTPException(status_code=404, detail="Absence not found.")
        if absence.faculty_id != current_user.id and current_user.role not in {"hod", "dean", "super_admin"}:
            raise HTTPException(status_code=404, detail="Absence not found.")
        absences = [absence]
    suggestions = []
    for absence in absences:
        for candidate in suggest_candidates(session, absence.id):
            suggestions.append({
                "id": candidate.faculty_id,
                "suggestion_id": candidate.faculty_id,
                "faculty_id": candidate.faculty_id,
                "name": candidate.name,
                "email": candidate.email,
                "score": candidate.score,
                "reason": candidate.reason,
                "absence_id": absence.id,
            })
    return {"suggestions": suggestions, "items": suggestions}


@router.post("/substitutions/suggestions/{suggestion_id}/select")
def select_substitute_suggestion(
    suggestion_id: int,
    payload: dict,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    absence_id = payload.get("absence_id")
    if absence_id is None:
        raise HTTPException(status_code=422, detail="absence_id is required.")
    try:
        substitution = create_substitution(
            session,
            int(absence_id),
            suggestion_id,
            current_user.id,
        )
    except SubstitutionNotFound as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    except SubstitutionForbidden as error:
        raise HTTPException(status_code=403, detail=str(error)) from error
    except SubstitutionConflict as error:
        raise HTTPException(status_code=409, detail=str(error)) from error
    return _substitution_row(session, substitution)


@router.get("/reports")
def get_reports(
    department_id: str | None = Query(default=None),
    start_date: dt_date | None = Query(default=None),
    end_date: dt_date | None = Query(default=None),
    scope: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    if current_user.role == "faculty":
        department = current_user.department
    else:
        department = department_id or (None if current_user.role in {"super_admin", "dean"} else current_user.department)
    absence_statement = select(Absence).join(User, User.id == Absence.faculty_id)
    if department:
        absence_statement = absence_statement.where(User.department == department)
    if start_date:
        absence_statement = absence_statement.where(Absence.date >= start_date)
    if end_date:
        absence_statement = absence_statement.where(Absence.date <= end_date)
    if scope == "me":
        absence_statement = absence_statement.where(Absence.faculty_id == current_user.id)
    absences = list(session.scalars(absence_statement))
    approved = int(session.scalar(
        select(func.count(Substitution.id)).where(Substitution.status == "approved")
    ) or 0)
    rejected = int(session.scalar(
        select(func.count(Substitution.id)).where(Substitution.status.in_(("declined", "rejected")))
    ) or 0)
    pending = int(session.scalar(
        select(func.count(Substitution.id)).where(Substitution.status == "pending")
    ) or 0)
    return {
        "faculty_absences": len(absences),
        "absence_count": len(absences),
        "total_absences": len(absences),
        "approved_adjustments": approved,
        "accepted_requests": approved,
        "rejected_requests": rejected,
        "declined_requests": rejected,
        "pending_requests": pending,
        "compensated_hours": 0,
        "pending_compensation_hours": len(absences) - approved,
        "export_supported": False,
    }


@router.get("/reports/workload")
def get_workload_report(
    department_id: str | None = Query(default=None),
    scope: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    department = department_id or (None if current_user.role in {"super_admin", "dean"} else current_user.department)
    statement = select(User).where(User.role == "faculty", User.teaches.is_(True))
    if scope == "me":
        statement = statement.where(User.id == current_user.id)
    elif department:
        statement = statement.where(User.department == department)
    rows = []
    for faculty in session.scalars(statement.order_by(User.name)):
        assigned = int(session.scalar(select(func.count(Timetable.id)).where(Timetable.faculty_id == faculty.id)) or 0)
        missed = int(session.scalar(select(func.count(Absence.id)).where(Absence.faculty_id == faculty.id)) or 0)
        rows.append({
            "id": faculty.id,
            "faculty_name": faculty.name,
            "department_name": faculty.department,
            "assigned_hours": assigned,
            "missed_hours": missed,
            "pending_compensation_hours": missed,
            "compensated_hours": 0,
        })
    return {"workload": rows, "faculty": rows, "items": rows}


@router.get("/reports/adjustments")
def get_adjustment_report(
    department_id: str | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    statement = select(Substitution).where(Substitution.status.in_(("accepted", "approved", "declined", "rejected")))
    rows = [_substitution_row(session, row) for row in session.scalars(statement.order_by(Substitution.responded_at.desc(), Substitution.id.desc()))]
    if department_id:
        rows = [row for row in rows if True]
    return {"adjustments": rows, "history": rows, "items": rows}


@router.get("/reports/rooms")
def get_room_report(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    rows = []
    for room in session.scalars(select(Room).order_by(Room.name)):
        scheduled = int(session.scalar(select(func.count(Timetable.id)).where(Timetable.room_id == room.id)) or 0)
        rows.append({
            "id": room.id,
            "name": room.name,
            "classroom": room.name,
            "capacity": room.capacity,
            "scheduled_periods": scheduled,
            "utilization": scheduled,
        })
    return {"rooms": rows, "utilization": rows, "items": rows}


@router.get("/dean/substitution-activity")
def get_dean_substitution_activity(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    if current_user.role not in {"super_admin", "dean"}:
        raise HTTPException(status_code=403, detail="Only Dean or super-admin users may access this data.")
    counts = {}
    for value in ("pending", "accepted", "approved", "declined", "rejected"):
        counts[value] = int(session.scalar(select(func.count(Substitution.id)).where(Substitution.status == value)) or 0)
    return {
        "pending": counts["pending"],
        "accepted": counts["accepted"],
        "approved": counts["approved"],
        "declined": counts["declined"],
        "rejected": counts["rejected"],
        "trend": [],
        "department_wise": [],
    }


@router.get("/dean/alerts")
def get_dean_alerts(
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, list[dict[str, object]]]:
    return get_notifications(current_user=current_user, session=session)


@router.get("/dean/reports")
def get_dean_reports(
    department_id: str | None = Query(default=None),
    start_date: dt_date | None = Query(default=None),
    end_date: dt_date | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    if current_user.role not in {"super_admin", "dean"}:
        raise HTTPException(status_code=403, detail="Only Dean or super-admin users may access this report.")
    return get_reports(department_id, start_date, end_date, None, current_user, session)
