from pydantic import BaseModel, Field

VALID_TICKET_STATUSES = [
    "OPEN",
    "ASSIGNED",
    "IN_PROGRESS",
    "WAITING_FOR_STUDENT",
    "RESOLVED",
    "CLOSED",
    "REOPENED",
]

VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "URGENT"]


class TicketCreateRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=3000)
    category: str = Field(default="general", max_length=80)
    subcategory: str | None = Field(default=None, max_length=80)
    priority: str = Field(default="MEDIUM")
    department_key: str = Field(default="student_support", max_length=80)
    submission_group_id: str | None = Field(default=None, max_length=64)
    idempotency_key: str | None = Field(default=None, max_length=128)
    ai_summary: str | None = None
    ai_prediction: dict | None = None
    requires_human_review: bool | None = None
    auto_assign: bool = True


class TicketBatchCreateRequest(BaseModel):
    concerns: list[TicketCreateRequest] = Field(min_length=1, max_length=10)
    submission_group_id: str | None = Field(default=None, max_length=64)
    idempotency_key: str | None = Field(default=None, max_length=128)
    auto_assign: bool = True


class TicketAssignRequest(BaseModel):
    staff_id: str | None = Field(default=None, max_length=64)
    unassign: bool = False
    reason: str = Field(default="", max_length=500)
    allow_cross_department: bool = False


class TicketUpdateActionRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    kind: str = Field(default="update")
    status: str | None = None
    is_internal: bool = False


class TicketMetadataPatchRequest(BaseModel):
    priority: str | None = None
    category: str | None = Field(default=None, max_length=80)
    subcategory: str | None = Field(default=None, max_length=80)
    department_key: str | None = Field(default=None, max_length=80)
    reason: str = Field(default="", max_length=500)


class TicketFeedbackRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default="", max_length=1000)


class DepartmentCreateRequest(BaseModel):
    key: str = Field(min_length=2, max_length=60)
    name: str = Field(min_length=2, max_length=120)
    category: str = Field(min_length=2, max_length=80)
    description: str = Field(default="", max_length=500)
    wait_days: int = Field(default=1, ge=0, le=90)


class DepartmentPatchRequest(BaseModel):
    name: str | None = None
    category: str | None = None
    description: str | None = None
    wait_days: int | None = Field(default=None, ge=0, le=90)
    is_active: bool | None = None


class SLAPolicyUpdateRequest(BaseModel):
    response_hours: int = Field(ge=1, le=720)
    resolution_hours: int = Field(ge=1, le=2160)


class UserAdminPatchRequest(BaseModel):
    role: str | None = None
    department_key: str | None = Field(default=None, max_length=80)
    is_active: bool | None = None
    staff_title: str | None = Field(default=None, max_length=120)
