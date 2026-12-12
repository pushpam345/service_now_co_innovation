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
    submission_group_id: str | None = None
    ai_summary: str | None = None
    ai_prediction: dict | None = None


class TicketUpdateActionRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1500)
    kind: str = Field(default="update")
    status: str | None = None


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
