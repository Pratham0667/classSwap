from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SubstitutionCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    absence_id: int = Field(gt=0, strict=True)
    substitute_id: int = Field(gt=0, strict=True)


class SubstitutionRespond(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["accepted", "declined"]


class SubstitutionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    absence_id: int
    substitute_id: int
    room_id: int
    date: date
    period_no: int
    status: str
    created_at: datetime
    responded_at: datetime | None


class SubstitutionActionRead(BaseModel):
    substitution: SubstitutionRead
    next_request: SubstitutionRead | None


class InboxItemRead(BaseModel):
    substitution: SubstitutionRead
    absent_faculty: str
    subject: str
    section: str


class FreeRoomRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    type: str
    capacity: int


class ExpireOverdueResult(BaseModel):
    substitution_id: int
    absence_id: int
    next_request_id: int | None
    escalated_to: str | None


class ExpireOverdueRead(BaseModel):
    results: list[ExpireOverdueResult]


class EscalatedAbsenceRead(BaseModel):
    absence_id: int
    absent_faculty: str
    department: str
    date: date
    period_no: int
    escalated_to: str
    escalated_position: str
