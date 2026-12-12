from datetime import datetime, timedelta, timezone
import json
from uuid import uuid4

from app.database.connection import get_db
from app.schemas.tickets import (
    TicketCreateRequest,
    TicketFeedbackRequest,
    TicketUpdateActionRequest,
    VALID_PRIORITIES,
    VALID_TICKET_STATUSES,
)

ALLOWED_TRANSITIONS = {
    "OPEN": {"ASSIGNED", "IN_PROGRESS", "WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
    "ASSIGNED": {"IN_PROGRESS", "WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
    "IN_PROGRESS": {"WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
    "WAITING_FOR_STUDENT": {"IN_PROGRESS", "RESOLVED", "CLOSED"},
    "RESOLVED": {"CLOSED", "REOPENED"},
    "CLOSED": {"REOPENED"},
    "REOPENED": {"ASSIGNED", "IN_PROGRESS", "WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
}


def _readable_category(value: str) -> str:
    return " ".join(part.capitalize() for part in value.replace("-", "_").split("_") if part)


def _normalize_priority(priority: str) -> str:
    upper = (priority or "MEDIUM").upper()
    return upper if upper in VALID_PRIORITIES else "MEDIUM"


def _serialize_ticket(conn, row) -> dict:
    updates = conn.execute(
        """
        SELECT id, title, message, actor, old_status, new_status, kind, created_at
        FROM ticket_updates
        WHERE ticket_id = ?
        ORDER BY created_at ASC
        """,
        (row["id"],),
    ).fetchall()

    ai_row = conn.execute(
        """
        SELECT category, subcategory, priority_recommendation, confidence,
               recommended_department_key, evidence_json, requires_human_review, analysis_mode
        FROM ai_predictions
        WHERE ticket_id = ?
        ORDER BY created_at DESC LIMIT 1
        """,
        (row["id"],),
    ).fetchone()

    ai_prediction = None
    if ai_row:
        ai_prediction = {
            "category": ai_row["category"],
            "subcategory": ai_row["subcategory"],
            "priority_recommendation": ai_row["priority_recommendation"],
            "confidence": ai_row["confidence"],
            "recommended_department_key": ai_row["recommended_department_key"],
            "evidence": json.loads(ai_row["evidence_json"]),
            "requires_human_review": bool(ai_row["requires_human_review"]),
            "analysis_mode": ai_row["analysis_mode"],
        }

    return {
        "id": row["id"],
        "ticket_id": row["ticket_id"],
        "submission_group_id": row["submission_group_id"],
        "student_user_id": row["student_user_id"],
        "title": row["title"],
        "summary": row["summary"],
        "description": row["description"],
        "category": row["category"],
        "subcategory": row["subcategory"],
        "priority": row["priority"],
        "status": row["status"],
        "department": row["department"],
        "department_key": row["department_key"],
        "assigned_staff_id": row["assigned_staff_id"],
        "assigned_staff": row["assigned_staff"],
        "resolution": row["resolution"],
        "sla_due_at": row["sla_due_at"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "ai_prediction": ai_prediction,
        "updates": [dict(u) for u in updates],
    }


def create_ticket(payload: TicketCreateRequest, student_user: dict) -> dict:
    now_dt = datetime.now(timezone.utc)
    now = now_dt.isoformat()
    priority = _normalize_priority(payload.priority)

    with get_db() as conn:
        dept = conn.execute(
            "SELECT * FROM departments WHERE key = ? AND is_active = true",
            (payload.department_key,),
        ).fetchone()
        if dept is None:
            dept = conn.execute(
                "SELECT * FROM departments WHERE key = 'student_support'"
            ).fetchone()
        if dept is None:
            raise ValueError(f"Department '{payload.department_key}' not found.")

        sla = conn.execute(
            "SELECT resolution_hours FROM sla_policies WHERE priority = ?",
            (priority,),
        ).fetchone()
        res_hours = sla["resolution_hours"] if sla else 72
        sla_due_at = (now_dt + timedelta(hours=res_hours)).isoformat()

        internal_id = f"tkt-{uuid4().hex[:10]}"
        short_num = str(int(uuid4().hex[:4], 16) % 900 + 100)
        public_ticket_id = f"UNI-{now_dt.year}-{short_num}{uuid4().hex[:2].upper()}"
        subcat = payload.subcategory or (
            payload.ai_prediction.get("subcategory") if payload.ai_prediction else None
        )
        summary = (payload.ai_summary or payload.description.strip()[:180]).strip()
        display_category = _readable_category(payload.category)

        # Transactional insert across ticket, AI prediction, timeline update, and notification
        conn.execute(
            """
            INSERT INTO tickets (
                id, ticket_id, submission_group_id, student_user_id, title,
                summary, description, category, subcategory, priority, status,
                department, department_key, assigned_staff_id, assigned_staff,
                resolution, sla_due_at, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, NULL, NULL, NULL, ?, ?, ?)
            """,
            (
                internal_id,
                public_ticket_id,
                payload.submission_group_id,
                student_user["id"],
                payload.title.strip(),
                summary,
                payload.description.strip(),
                display_category,
                subcat,
                priority,
                dept["name"],
                dept["key"],
                sla_due_at,
                now,
                now,
            ),
        )

        if payload.ai_prediction:
            pred = payload.ai_prediction
            conn.execute(
                """
                INSERT INTO ai_predictions (
                    id, ticket_id, category, subcategory, priority_recommendation,
                    confidence, recommended_department_key, evidence_json,
                    requires_human_review, analysis_mode, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    f"pred-{uuid4().hex[:10]}",
                    internal_id,
                    str(pred.get("category", payload.category)),
                    pred.get("subcategory"),
                    _normalize_priority(str(pred.get("priority_recommendation", priority))),
                    pred.get("confidence"),
                    str(pred.get("recommended_department_key", dept["key"])),
                    json.dumps(pred.get("evidence", [])),
                    bool(pred.get("requires_human_review")),
                    str(pred.get("analysis_mode", "llm")),
                    now,
                ),
            )

        conn.execute(
            """
            INSERT INTO ticket_updates (id, ticket_id, title, message, actor, old_status, new_status, kind, created_at)
            VALUES (?, ?, 'Concern submitted', 'Your concern has been confirmed and added to the student support queue.', ?, NULL, 'OPEN', 'created', ?)
            """,
            (f"upd-{uuid4().hex[:10]}", internal_id, student_user["name"], now),
        )

        conn.execute(
            """
            INSERT INTO notifications (id, user_id, title, body, ticket_id, is_read, type, created_at)
            VALUES (?, ?, 'Your concern has been submitted', ?, ?, false, 'created', ?)
            """,
            (
                f"notif-{uuid4().hex[:10]}",
                student_user["id"],
                f"{public_ticket_id} is now open and routed to {dept['name']}.",
                public_ticket_id,
                now,
            ),
        )

        conn.commit()
        row = conn.execute("SELECT * FROM tickets WHERE id = ?", (internal_id,)).fetchone()
        return _serialize_ticket(conn, row)


def list_student_tickets(student_user_id: str) -> list[dict]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM tickets WHERE student_user_id = ? ORDER BY created_at DESC",
            (student_user_id,),
        ).fetchall()
        return [_serialize_ticket(conn, row) for row in rows]


def list_tickets_for_role(user: dict) -> list[dict]:
    role = user["role"].upper()
    with get_db() as conn:
        if role == "ADMIN":
            rows = conn.execute(
                "SELECT * FROM tickets ORDER BY created_at DESC"
            ).fetchall()
        elif role == "STAFF":
            dept_key = user.get("department_key")
            rows = conn.execute(
                "SELECT * FROM tickets WHERE department_key = ? ORDER BY created_at DESC",
                (dept_key,),
            ).fetchall()
        else:
            raise PermissionError("Students cannot list all tickets.")
        return [_serialize_ticket(conn, row) for row in rows]


def get_ticket_with_access(ticket_identifier: str, user: dict) -> dict | None:
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM tickets WHERE id = ? OR ticket_id = ?",
            (ticket_identifier, ticket_identifier),
        ).fetchone()
        if row is None:
            return None

        role = user["role"].upper()
        if role == "STUDENT" and row["student_user_id"] != user["id"]:
            raise PermissionError("You can only view your own tickets.")
        if role == "STAFF" and row["department_key"] != user.get("department_key"):
            raise PermissionError("You can only view tickets in your department.")

        return _serialize_ticket(conn, row)


def assign_ticket_to_staff(ticket_identifier: str, staff_user: dict) -> dict | None:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM tickets WHERE id = ? OR ticket_id = ?",
            (ticket_identifier, ticket_identifier),
        ).fetchone()
        if row is None:
            return None

        if (
            staff_user["role"].upper() == "STAFF"
            and row["department_key"] != staff_user.get("department_key")
        ):
            raise PermissionError("Cannot assign tickets outside your department.")

        old_status = row["status"]
        new_status = "ASSIGNED" if old_status == "OPEN" else old_status
        conn.execute(
            """
            UPDATE tickets
            SET assigned_staff_id = ?, assigned_staff = ?, status = ?, updated_at = ?
            WHERE id = ?
            """,
            (staff_user["id"], staff_user["name"], new_status, now, row["id"]),
        )
        conn.execute(
            """
            INSERT INTO ticket_updates (id, ticket_id, title, message, actor, old_status, new_status, kind, created_at)
            VALUES (?, ?, 'Request assigned', ?, ?, ?, ?, 'assigned', ?)
            """,
            (
                f"upd-{uuid4().hex[:10]}",
                row["id"],
                f"This request is now being handled by {staff_user['name']}.",
                staff_user["name"],
                old_status,
                new_status,
                now,
            ),
        )
        conn.execute(
            """
            INSERT INTO notifications (id, user_id, title, body, ticket_id, is_read, type, created_at)
            VALUES (?, ?, 'Your request has been assigned', ?, ?, false, 'assigned', ?)
            """,
            (
                f"notif-{uuid4().hex[:10]}",
                row["student_user_id"],
                f"{row['ticket_id']} is now assigned to {staff_user['name']}.",
                row["ticket_id"],
                now,
            ),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM tickets WHERE id = ?", (row["id"],)).fetchone()
        return _serialize_ticket(conn, updated)


def add_ticket_update(
    ticket_identifier: str,
    payload: TicketUpdateActionRequest,
    actor_user: dict,
) -> dict | None:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM tickets WHERE id = ? OR ticket_id = ?",
            (ticket_identifier, ticket_identifier),
        ).fetchone()
        if row is None:
            return None

        role = actor_user["role"].upper()
        if role == "STUDENT" and row["student_user_id"] != actor_user["id"]:
            raise PermissionError("Cannot update another student's ticket.")
        if role == "STAFF" and row["department_key"] != actor_user.get("department_key"):
            raise PermissionError("Cannot update tickets outside your department.")

        old_status = row["status"]
        target_status = payload.status.upper() if payload.status else None
        if payload.kind == "resolved" and target_status is None:
            target_status = "RESOLVED"
        elif payload.kind == "request" and target_status is None:
            target_status = "WAITING_FOR_STUDENT"

        new_status = old_status
        if target_status and target_status != old_status:
            if target_status not in VALID_TICKET_STATUSES:
                raise ValueError(f"Invalid ticket status: {target_status}")
            allowed = ALLOWED_TRANSITIONS.get(old_status, set())
            if target_status not in allowed:
                raise ValueError(
                    f"Status transition {old_status} -> {target_status} is not allowed."
                )
            new_status = target_status

        resolution = row["resolution"]
        if payload.kind == "resolved" or new_status == "RESOLVED":
            resolution = payload.message.strip()

        conn.execute(
            """
            UPDATE tickets
            SET status = ?, resolution = ?, updated_at = ?
            WHERE id = ?
            """,
            (new_status, resolution, now, row["id"]),
        )

        title = (
            "More information requested"
            if payload.kind == "request"
            else "Request resolved"
            if payload.kind == "resolved"
            else "Support team update"
        )
        conn.execute(
            """
            INSERT INTO ticket_updates (id, ticket_id, title, message, actor, old_status, new_status, kind, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                f"upd-{uuid4().hex[:10]}",
                row["id"],
                title,
                payload.message.strip(),
                actor_user["name"],
                old_status,
                new_status,
                payload.kind,
                now,
            ),
        )

        if actor_user["id"] != row["student_user_id"]:
            conn.execute(
                """
                INSERT INTO notifications (id, user_id, title, body, ticket_id, is_read, type, created_at)
                VALUES (?, ?, ?, ?, ?, false, ?, ?)
                """,
                (
                    f"notif-{uuid4().hex[:10]}",
                    row["student_user_id"],
                    title,
                    payload.message.strip()[:160],
                    row["ticket_id"],
                    payload.kind,
                    now,
                ),
            )

        conn.commit()
        updated = conn.execute("SELECT * FROM tickets WHERE id = ?", (row["id"],)).fetchone()
        return _serialize_ticket(conn, updated)


def add_ticket_feedback(
    ticket_identifier: str,
    payload: TicketFeedbackRequest,
    student_user: dict,
) -> dict | None:
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM tickets WHERE id = ? OR ticket_id = ?",
            (ticket_identifier, ticket_identifier),
        ).fetchone()
        if row is None:
            return None
        if row["student_user_id"] != student_user["id"]:
            raise PermissionError("You can only submit feedback for your own ticket.")

        fb_id = f"fb-{uuid4().hex[:10]}"
        conn.execute(
            """
            INSERT INTO feedback (id, ticket_id, student_user_id, rating, comment, created_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (fb_id, row["id"], student_user["id"], payload.rating, payload.comment.strip(), now),
        )
        conn.commit()
        return {
            "id": fb_id,
            "ticket_id": row["ticket_id"],
            "rating": payload.rating,
            "comment": payload.comment.strip(),
            "created_at": now,
        }
