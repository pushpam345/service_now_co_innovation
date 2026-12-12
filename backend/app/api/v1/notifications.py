from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import get_current_user
from app.database.connection import get_db

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


@router.get("/my")
def my_notifications(current_user: dict = Depends(get_current_user)):
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT id, title, body, ticket_id, is_read, type, created_at
            FROM notifications
            WHERE user_id = ?
            ORDER BY created_at DESC
            """,
            (current_user["id"],),
        ).fetchall()
    return {
        "notifications": [
            {
                "id": r["id"],
                "title": r["title"],
                "body": r["body"],
                "ticket_id": r["ticket_id"],
                "read": bool(r["is_read"]),
                "type": r["type"],
                "created_at": r["created_at"],
            }
            for r in rows
        ]
    }


@router.patch("/{notification_id}/read")
def mark_notification_read(
    notification_id: str,
    current_user: dict = Depends(get_current_user),
):
    with get_db() as conn:
        cur = conn.execute(
            "UPDATE notifications SET is_read = true WHERE id = ? AND user_id = ?",
            (notification_id, current_user["id"]),
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Notification not found.")
    return {"id": notification_id, "read": True}
