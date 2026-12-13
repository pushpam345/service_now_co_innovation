from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_current_user
from app.services.notification_service import (
    list_user_notifications,
    mark_all_notifications_read,
    mark_notification_read,
)

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("/my")
@router.get("")
def my_notifications(current_user: dict = Depends(get_current_user)):
    return list_user_notifications(current_user["id"])


@router.patch("/read-all")
def mark_all_read_endpoint(current_user: dict = Depends(get_current_user)):
    return mark_all_notifications_read(current_user["id"])


@router.patch("/{notification_id}/read")
def mark_notification_read_endpoint(
    notification_id: str,
    current_user: dict = Depends(get_current_user),
):
    try:
        updated = mark_notification_read(notification_id, current_user["id"])
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc))
    if updated is None:
        raise HTTPException(status_code=404, detail="Notification not found.")
    return updated
