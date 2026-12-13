from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user, require_roles
from app.schemas.tickets import (
    TicketAssignRequest,
    TicketBatchCreateRequest,
    TicketCreateRequest,
    TicketFeedbackRequest,
    TicketMetadataPatchRequest,
    TicketUpdateActionRequest,
)
from app.services.ticket_service import (
    add_ticket_feedback,
    add_ticket_update,
    assign_ticket_to_staff,
    create_ticket,
    create_tickets_batch,
    get_ticket_with_access,
    list_student_tickets,
    list_tickets_for_role,
    patch_ticket_metadata,
)

router = APIRouter(prefix="/api/tickets", tags=["Tickets"])


@router.post("", status_code=status.HTTP_201_CREATED)
def create_ticket_endpoint(
    payload: TicketCreateRequest,
    student_user: dict = Depends(require_roles("STUDENT")),
):
    try:
        return create_ticket(payload, student_user)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.post("/batch", status_code=status.HTTP_201_CREATED)
def create_tickets_batch_endpoint(
    payload: TicketBatchCreateRequest,
    student_user: dict = Depends(require_roles("STUDENT")),
):
    try:
        return create_tickets_batch(payload, student_user)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/my")
def my_tickets_endpoint(
    student_user: dict = Depends(require_roles("STUDENT")),
):
    tickets = list_student_tickets(student_user["id"])
    return {"tickets": tickets, "items": tickets}


@router.get("")
def all_tickets_endpoint(
    current_user: dict = Depends(require_roles("STAFF", "ADMIN")),
):
    try:
        tickets = list_tickets_for_role(current_user)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    return {"tickets": tickets, "items": tickets}


@router.get("/{ticket_id}")
def get_ticket_endpoint(
    ticket_id: str,
    current_user: dict = Depends(get_current_user),
):
    try:
        ticket = get_ticket_with_access(ticket_id, current_user)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    return ticket


@router.patch("/{ticket_id}")
def patch_ticket_endpoint(
    ticket_id: str,
    payload: TicketMetadataPatchRequest,
    current_user: dict = Depends(require_roles("STAFF", "ADMIN")),
):
    try:
        ticket = patch_ticket_metadata(ticket_id, payload, current_user)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    return ticket


@router.patch("/{ticket_id}/assign")
def assign_ticket_endpoint(
    ticket_id: str,
    payload: TicketAssignRequest | None = None,
    staff_user: dict = Depends(require_roles("STAFF", "ADMIN")),
):
    try:
        ticket = assign_ticket_to_staff(ticket_id, staff_user, payload)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    return ticket


@router.post("/{ticket_id}/updates")
@router.patch("/{ticket_id}/status")
def update_ticket_endpoint(
    ticket_id: str,
    payload: TicketUpdateActionRequest,
    current_user: dict = Depends(get_current_user),
):
    try:
        ticket = add_ticket_update(ticket_id, payload, current_user)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if ticket is None:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    return ticket


@router.post("/{ticket_id}/feedback", status_code=status.HTTP_201_CREATED)
def feedback_endpoint(
    ticket_id: str,
    payload: TicketFeedbackRequest,
    student_user: dict = Depends(require_roles("STUDENT")),
):
    try:
        fb = add_ticket_feedback(ticket_id, payload, student_user)
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    if fb is None:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    return fb
