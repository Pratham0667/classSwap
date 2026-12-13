from datetime import date

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AbsenceCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: date
    periods: list[int] | None = Field(default=None, min_length=1, max_length=7)
    reason: str = Field(min_length=1, max_length=255)
    start_time: str | None = Field(default=None, max_length=10)
    end_time: str | None = Field(default=None, max_length=10)
    category: str | None = Field(default=None, max_length=80)

    @field_validator("periods")
    @classmethod
    def validate_periods(cls, periods: list[int] | None) -> list[int] | None:
        if periods is None:
            return None
        if len(set(periods)) != len(periods):
            raise ValueError("Periods must not be repeated.")
        if any(period < 1 or period > 7 for period in periods):
            raise ValueError("Periods must be between 1 and 7.")
        return sorted(periods)


class AbsenceRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    timetable_id: int
    faculty_id: int
    date: date
    period_no: int
    reason: str
