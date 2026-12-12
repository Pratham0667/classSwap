
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.models import Absence, Leave, Timetable, User


class AbsenceSelectionError(ValueError):
    pass


class AbsenceConflict(ValueError):
    pass


class AbsenceNotFound(LookupError):
    pass


def _create_absences(
    session: Session,
    faculty_id: int,
    absence_date: date,
    periods: list[int],
    reason: str,
) -> list[Absence]:

    # Absences cannot be marked on Sunday.
    if absence_date.weekday() == 6:
        raise AbsenceSelectionError(
            "Absences cannot be marked on Sunday."
        )

    # Validate selected periods.
    if not periods or len(set(periods)) != len(periods):
        raise AbsenceSelectionError(
            "Select one or more distinct periods."
        )

    if any(period < 1 or period > 7 for period in periods):
        raise AbsenceSelectionError(
            "Periods must be between 1 and 7."
        )

    # Validate reason.
    if not reason or not reason.strip():
        raise AbsenceSelectionError(
            "Please provide a reason for the absence."
        )

    # Check whether whole-day leave already exists.
    existing_leave = session.get(
        Leave,
        (faculty_id, absence_date),
    )

    if existing_leave is not None:
        raise AbsenceConflict(
            "A whole-day leave is already recorded for this date."
        )

    # Find the faculty member's scheduled classes.
    scheduled_classes = list(
        session.scalars(
            select(Timetable).where(
                Timetable.faculty_id == faculty_id,
                Timetable.day_of_week == absence_date.weekday(),
                Timetable.period_no.in_(periods),
            )
        )
    )

    # Ensure every selected period has a scheduled class.
    scheduled_periods = {
        row.period_no for row in scheduled_classes
    }

    missing_periods = sorted(
        set(periods) - scheduled_periods
    )

    if missing_periods:
        raise AbsenceSelectionError(
            "You do not have a scheduled class in period(s): %s."
            % ", ".join(str(period) for period in missing_periods)
        )

    # Check for existing absences.
    existing_periods = set(
        session.scalars(
            select(Absence.period_no).where(
                Absence.faculty_id == faculty_id,
                Absence.date == absence_date,
                Absence.period_no.in_(periods),
            )
        )
    )

    duplicate_periods = sorted(
        existing_periods.intersection(periods)
    )

    if duplicate_periods:
        raise AbsenceConflict(
            "An absence is already recorded for period(s): %s."
            % ", ".join(str(period) for period in duplicate_periods)
        )

    # Create absence records.
    absences = [
        Absence(
            timetable_id=scheduled_class.id,
            faculty_id=faculty_id,
            date=absence_date,
            period_no=scheduled_class.period_no,
            reason=reason.strip(),
        )
        for scheduled_class in scheduled_classes
    ]

    session.add_all(absences)

    # Send pending changes to the database.
    # The caller is responsible for committing the transaction.
    session.flush()

    return absences


def mark_absence(
    session: Session,
    faculty: User,
    absence_date: date,
    periods: list[int],
    reason: str,
) -> list[Absence]:

    # Check faculty eligibility. Dean is read-only and students are not teachers.
    if faculty.role not in {"faculty", "hod", "super_admin"} or not faculty.teaches:
        raise AbsenceSelectionError(
            "This account is not eligible to mark teaching absences."
        )

    # Non-administrators cannot mark past absences.
    if (
        absence_date < date.today()
        and faculty.role != "super_admin"
    ):
        raise AbsenceSelectionError(
            "Past absences require a full administrator."
        )

    # Use a savepoint if the caller already owns a transaction.
    if session.in_transaction():
        with session.begin_nested():
            return _create_absences(
                session,
                faculty.id,
                absence_date,
                periods,
                reason,
            )

    # Otherwise, create a transaction for this operation.
    with session.begin():
        return _create_absences(
            session,
            faculty.id,
            absence_date,
            periods,
            reason,
        )


def get_absence(
    session: Session,
    absence_id: int,
) -> Absence:

    absence = session.get(Absence, absence_id)

    if absence is None:
        raise AbsenceNotFound("Absence not found.")

    return absence
