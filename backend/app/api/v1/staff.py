from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from app.core.dependencies import require_roles
from app.schemas.tickets import TicketAssignRequest
from app.services.assignment_service import list_eligible_staff_for_user
from app.services.ticket_service import assign_ticket_to_staff, list_tickets_for_role

router = APIRouter(prefix="/api/staff", tags=["Staff Assignment"])


class StaffAssignBody(BaseModel):
    ticket_id: str = Field(min_length=1, max_length=64)
    staff_id: str | None = Field(default=None, max_length=64)
    unassign: bool = False
    reason: str = Field(default="", max_length=500)
    allow_cross_department: bool = False


@router.get("/assigned")
def staff_assigned_tickets(
    current_user: dict = Depends(require_roles("STAFF", "ADMIN")),
):
    tickets = list_tickets_for_role(current_user)
    assigned = [t for t in tickets if t.get("assigned_staff_id") == current_user["id"]]
    queue = [t for t in tickets if not t.get("assigned_staff_id")]
    return {"tickets": assigned, "assigned": assigned, "queue": queue}


@router.get("/workload")
def staff_workload(
    department_key: str | None = Query(default=None),
    current_user: dict = Depends(require_roles("STAFF", "ADMIN")),
):
    try:
        staff = list_eligible_staff_for_user(current_user, department_key)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    return {"staff": staff}


@router.post("/assign")
def staff_assign_endpoint(
    payload: StaffAssignBody,
    current_user: dict = Depends(require_roles("STAFF", "ADMIN")),
):
    try:
        ticket = assign_ticket_to_staff(
            payload.ticket_id,
            current_user,
            TicketAssignRequest(
                staff_id=payload.staff_id,
                unassign=payload.unassign,
                reason=payload.reason,
                allow_cross_department=payload.allow_cross_department,
            ),
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    return ticket
