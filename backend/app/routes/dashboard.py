
import re
from datetime import date, datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from backend.app.core.dependencies import require_report_reader, require_roles
from backend.app.database import get_db
from backend.app.models import User
from backend.app.services.dashboard import build_dashboard_data
from backend.app.services.reports import build_monthly_report, render_monthly_csv


router = APIRouter()
MONTH_PATTERN = re.compile(r"^\d{4}-\d{2}$")


def _department_scope(current_user: User, requested: str | None) -> str | None:
    if current_user.role in {"super_admin", "dean"}:
        return requested
    if requested and requested != current_user.department:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only view reports for your department.",
        )
    return current_user.department


def _parse_month(month: str | None) -> date:
    if month is None:
        today = date.today()
        return today.replace(day=1)
    if not MONTH_PATTERN.fullmatch(month):
        raise HTTPException(status_code=422, detail="Month must use the YYYY-MM format.")
    try:
        return datetime.strptime(month, "%Y-%m").date().replace(day=1)
    except ValueError as error:
        raise HTTPException(status_code=422, detail="Month must be a valid calendar month.") from error


@router.get("/stats/dashboard")
def read_dashboard_stats(
    selected_date: date | None = Query(default=None, alias="date"),
    department: str | None = None,
    current_user: User = Depends(require_roles("faculty", "hod", "super_admin", "dean")),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    scope = _department_scope(current_user, department)
    return build_dashboard_data(session, selected_date or date.today(), scope)


@router.get("/dashboard", deprecated=True)
def read_dashboard(
    selected_date: date | None = Query(default=None, alias="date"),
    department: str | None = None,
    current_user: User = Depends(require_roles("faculty", "hod", "super_admin", "dean")),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    scope = _department_scope(current_user, department)
    data = build_dashboard_data(session, selected_date or date.today(), scope)
    return data


@router.get("/reports")
def read_monthly_report(
    month: str | None = None,
    department: str | None = None,
    current_user: User = Depends(require_report_reader),
    session: Session = Depends(get_db),
) -> dict[str, object]:
    scope = _department_scope(current_user, department)
    report = build_monthly_report(session, _parse_month(month), scope)
    return report


@router.get("/reports/monthly")
def download_monthly_report(
    month: str | None = None,
    department: str | None = None,
    current_user: User = Depends(require_report_reader),
    session: Session = Depends(get_db),
) -> StreamingResponse:
    scope = _department_scope(current_user, department)
    report = build_monthly_report(session, _parse_month(month), scope)
    csv_content = render_monthly_csv(report)
    return StreamingResponse(
        iter([csv_content]),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="classswap-%s.csv"' % report["month"],
        },
    )
