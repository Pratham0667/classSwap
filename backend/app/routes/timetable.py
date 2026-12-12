
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from starlette.datastructures import UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app.core.authorization import can_import_timetable
from backend.app.core.csrf import require_csrf
from backend.app.core.dependencies import get_current_user, require_policy
from backend.app.database import get_db
from backend.app.models import Section, Timetable, User
from backend.app.services.timetable import (
    MAX_UPLOAD_BYTES,
    TimetableCsvError,
    TimetableHistoryConflict,
    build_timetable_grid,
    import_timetable_csv,
)


router = APIRouter(dependencies=[Depends(require_csrf)], tags=["Timetable"])


@router.get("/timetable")
def read_timetable(
    section: str | None = Query(default=None),
    faculty: str | None = Query(default=None),
    selected_date: date | None = Query(default=None, alias="date"),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    """Return timetable data; students are strictly scoped to their assigned section."""

    if current_user.role == "student":
        if current_user.section_id is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is not assigned to a section.",
            )

        assigned_section = session.get(Section, current_user.section_id)

        if assigned_section is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your assigned section is unavailable.",
            )

        if section is not None and section != assigned_section.name:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Students can only view their assigned section timetable.",
            )

        section = assigned_section.name

    context = build_timetable_grid(
        session,
        selected_date or date.today(),
        section_name=section,
        faculty_email=faculty,
    )

    # Students only receive faculty assigned to their own section.
    if current_user.role == "student":
        faculty_filter = list(
            session.scalars(
                select(User)
                .join(Timetable, Timetable.faculty_id == User.id)
                .where(
                    Timetable.section_id == current_user.section_id,
                    User.teaches.is_(True),
                )
                .distinct()
                .order_by(User.name)
            )
        )
    else:
        faculty_filter = context["faculty"]

    return {
        "selected_date": context["selected_date"].isoformat(),
        "selected_section": context["selected_section"],
        "selected_faculty": context["selected_faculty"],
        "days": context["days"],
        "filters": {
            "sections": [
                {
                    "id": item.id,
                    "name": item.name,
                    "semester": item.semester,
                }
                for item in context["sections"]
                if current_user.role != "student"
                or item.id == current_user.section_id
            ],
            "faculty": [
                {
                    "id": item.id,
                    "name": item.name,
                    "email": item.email,
                }
                for item in faculty_filter
            ],
        },
    }


@router.post("/timetable/import")
async def import_timetable(
    request: Request,
    actor: User = Depends(require_policy(can_import_timetable)),
    session: Session = Depends(get_db),
) -> dict[str, int]:
    try:
        form = await request.form(
            max_files=1,
            max_fields=5,
            max_part_size=MAX_UPLOAD_BYTES + 1,
        )
    except Exception as error:
        raise HTTPException(
            status_code=413,
            detail="The CSV file exceeds the 2 MB limit.",
        ) from error

    file = form.get("file")

    if not isinstance(file, UploadFile):
        raise HTTPException(
            status_code=422,
            detail="A timetable CSV file is required.",
        )

    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=415,
            detail="Upload a .csv timetable file.",
        )

    if file.content_type != "text/csv":
        raise HTTPException(
            status_code=415,
            detail="The uploaded file must have the text/csv content type.",
        )

    content = await file.read(MAX_UPLOAD_BYTES + 1)

    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail="The CSV file exceeds the 2 MB limit.",
        )

    try:
        imported_rows = import_timetable_csv(
            session,
            content,
            actor=actor,
        )
    except TimetableCsvError as error:
        raise HTTPException(
            status_code=422,
            detail={
                "message": str(error),
                "errors": error.errors,
            },
        ) from error
    except TimetableHistoryConflict as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail={
                "message": str(error),
                "errors": error.errors,
            },
        ) from error

    return {"imported_rows": imported_rows}
