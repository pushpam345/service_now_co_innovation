"""Persistent in-app notification service (Student 5)."""

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.database.connection import get_db


def _serialize_notification(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "title": row["title"],
        "body": row["body"],
        "message": row["body"],
        "ticket_id": row["ticket_id"],
        "read": bool(row["is_read"]),
        "is_read": bool(row["is_read"]),
        "type": row["type"],
        "event_key": row.get("event_key"),
        "created_at": row["created_at"],
    }


def create_notification(
    conn: Any,
    *,
    user_id: str,
    title: str,
    body: str,
    ticket_id: str | None = None,
    notif_type: str = "update",
    event_key: str | None = None,
    created_at: str | None = None,
) -> dict[str, Any] | None:
    """Persist an in-app notification, deduplicating by (user_id, event_key) when supplied."""
    if not user_id:
        return None

    if event_key:
        existing = conn.execute(
            "SELECT * FROM notifications WHERE user_id = ? AND event_key = ? LIMIT 1",
            (user_id, event_key),
        ).fetchone()
        if existing is not None:
            return _serialize_notification(existing)

    notif_id = f"notif-{uuid4().hex[:10]}"
    ts = created_at or datetime.now(timezone.utc).isoformat()
    conn.execute(
        """
        INSERT INTO notifications (id, user_id, title, body, ticket_id, is_read, type, event_key, created_at)
        VALUES (?, ?, ?, ?, ?, false, ?, ?, ?)
        """,
        (notif_id, user_id, title[:200], body, ticket_id, notif_type, event_key, ts),
    )
    return {
        "id": notif_id,
        "user_id": user_id,
        "title": title[:200],
        "body": body,
        "message": body,
        "ticket_id": ticket_id,
        "read": False,
        "is_read": False,
        "type": notif_type,
        "event_key": event_key,
        "created_at": ts,
    }


def notify_ticket_created(
    conn: Any,
    *,
    ticket_internal_id: str,
    public_ticket_id: str,
    student_user_id: str,
    department_name: str,
    assigned_staff_id: str | None = None,
    assigned_staff_name: str | None = None,
    created_at: str | None = None,
) -> None:
    create_notification(
        conn,
        user_id=student_user_id,
        title="Your concern has been submitted",
        body=(
            f"{public_ticket_id} is now open, routed to {department_name}"
            + (f", and assigned to {assigned_staff_name}." if assigned_staff_name else ".")
        ),
        ticket_id=public_ticket_id,
        notif_type="created",
        event_key=f"ticket_created:{ticket_internal_id}",
        created_at=created_at,
    )
    if assigned_staff_id and assigned_staff_id != student_user_id:
        create_notification(
            conn,
            user_id=assigned_staff_id,
            title="New support request assigned",
            body=f"{public_ticket_id} was routed to {department_name} and assigned to you.",
            ticket_id=public_ticket_id,
            notif_type="assigned",
            event_key=f"ticket_auto_assigned:{ticket_internal_id}:{assigned_staff_id}",
            created_at=created_at,
        )


def notify_ticket_assigned(
    conn: Any,
    *,
    assignment_id: str,
    public_ticket_id: str,
    student_user_id: str,
    new_staff_id: str | None,
    new_staff_name: str | None,
    previous_staff_id: str | None = None,
    actor_id: str | None = None,
    created_at: str | None = None,
) -> None:
    if new_staff_id:
        if student_user_id != actor_id:
            create_notification(
                conn,
                user_id=student_user_id,
                title="Your request has been assigned",
                body=f"{public_ticket_id} is now assigned to {new_staff_name}.",
                ticket_id=public_ticket_id,
                notif_type="assigned",
                event_key=f"ticket_assigned_student:{assignment_id}",
                created_at=created_at,
            )
        if new_staff_id != actor_id:
            create_notification(
                conn,
                user_id=new_staff_id,
                title="Ticket assigned to you",
                body=f"{public_ticket_id} has been assigned to you for review.",
                ticket_id=public_ticket_id,
                notif_type="assigned",
                event_key=f"ticket_assigned_staff:{assignment_id}:{new_staff_id}",
                created_at=created_at,
            )
    else:
        if student_user_id != actor_id:
            create_notification(
                conn,
                user_id=student_user_id,
                title="Your request returned to department queue",
                body=f"{public_ticket_id} is awaiting reassignment in the department queue.",
                ticket_id=public_ticket_id,
                notif_type="assigned",
                event_key=f"ticket_unassigned_student:{assignment_id}",
                created_at=created_at,
            )

    if previous_staff_id and previous_staff_id != new_staff_id and previous_staff_id != actor_id:
        create_notification(
            conn,
            user_id=previous_staff_id,
            title="Ticket reassigned",
            body=(
                f"{public_ticket_id} was reassigned to {new_staff_name}."
                if new_staff_name
                else f"{public_ticket_id} was moved back to the department queue."
            ),
            ticket_id=public_ticket_id,
            notif_type="assigned",
            event_key=f"ticket_reassigned_prev:{assignment_id}:{previous_staff_id}",
            created_at=created_at,
        )


def notify_ticket_update(
    conn: Any,
    *,
    update_id: str,
    public_ticket_id: str,
    student_user_id: str,
    assigned_staff_id: str | None,
    actor_id: str,
    actor_role: str,
    title: str,
    message: str,
    notif_type: str,
    is_internal: bool = False,
    created_at: str | None = None,
) -> None:
    if is_internal:
        return

    snippet = message.strip()[:180]
    role = (actor_role or "").upper()

    # Notify student when staff/admin posts an update, info request, resolution, or closure.
    if actor_id != student_user_id:
        create_notification(
            conn,
            user_id=student_user_id,
            title=title,
            body=f"{public_ticket_id}: {snippet}",
            ticket_id=public_ticket_id,
            notif_type=notif_type,
            event_key=f"ticket_update_student:{update_id}",
            created_at=created_at,
        )

    # Notify assigned staff when student responds, reopens, or closes a ticket.
    if role == "STUDENT" and assigned_staff_id and assigned_staff_id != actor_id:
        create_notification(
            conn,
            user_id=assigned_staff_id,
            title=f"Student update on {public_ticket_id}",
            body=snippet,
            ticket_id=public_ticket_id,
            notif_type=notif_type,
            event_key=f"ticket_update_staff:{update_id}",
            created_at=created_at,
        )


def list_user_notifications(user_id: str) -> dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT id, user_id, title, body, ticket_id, is_read, type, event_key, created_at
            FROM notifications
            WHERE user_id = ?
            ORDER BY created_at DESC
            """,
            (user_id,),
        ).fetchall()
    items = [_serialize_notification(r) for r in rows]
    unread_count = sum(1 for item in items if not item["is_read"])
    return {
        "notifications": items,
        "unread_count": unread_count,
    }


def mark_notification_read(notification_id: str, user_id: str, *, is_read: bool = True) -> dict[str, Any] | None:
    with get_db() as conn:
        existing = conn.execute(
            "SELECT * FROM notifications WHERE id = ?",
            (notification_id,),
        ).fetchone()
        if existing is None:
            return None
        if existing["user_id"] != user_id:
            raise PermissionError("You do not have permission to update this notification.")

        conn.execute(
            "UPDATE notifications SET is_read = ? WHERE id = ? AND user_id = ?",
            (bool(is_read), notification_id, user_id),
        )
        conn.commit()
        updated = conn.execute(
            "SELECT * FROM notifications WHERE id = ?",
            (notification_id,),
        ).fetchone()
    return _serialize_notification(updated)


def mark_all_notifications_read(user_id: str) -> dict[str, Any]:
    with get_db() as conn:
        cur = conn.execute(
            "UPDATE notifications SET is_read = true WHERE user_id = ? AND is_read = false",
            (user_id,),
        )
        conn.commit()
    return {"updated": cur.rowcount or 0, "unread_count": 0}
