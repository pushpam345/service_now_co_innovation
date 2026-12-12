"""Ticket lifecycle, grouped creation, metadata review, and feedback service."""

from datetime import datetime, timedelta, timezone
import json
from typing import Any
from uuid import uuid4

from app.database.connection import get_db
from app.schemas.tickets import (
    TicketAssignRequest,
    TicketBatchCreateRequest,
    TicketCreateRequest,
    TicketFeedbackRequest,
    TicketMetadataPatchRequest,
    TicketUpdateActionRequest,
    VALID_PRIORITIES,
    VALID_TICKET_STATUSES,
)
from app.services.analytics_service import is_ticket_overdue
from app.services.assignment_service import (
    assign_ticket_in_tx,
    auto_assign_ticket_in_tx,
    get_assignment_history,
)
from app.services.notification_service import (
    notify_ticket_created,
    notify_ticket_update,
)
from app.services.routing_service import resolve_department_routing

ALLOWED_TRANSITIONS: dict[str, set[str]] = {
    "OPEN": {"ASSIGNED", "IN_PROGRESS", "WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
    "ASSIGNED": {"OPEN", "IN_PROGRESS", "WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
    "IN_PROGRESS": {"ASSIGNED", "WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
    "WAITING_FOR_STUDENT": {"OPEN", "ASSIGNED", "IN_PROGRESS", "RESOLVED", "CLOSED"},
    "RESOLVED": {"CLOSED", "REOPENED"},
    "CLOSED": {"REOPENED"},
    "REOPENED": {"ASSIGNED", "IN_PROGRESS", "WAITING_FOR_STUDENT", "RESOLVED", "CLOSED"},
}

STUDENT_ALLOWED_TARGET_STATUSES = {"OPEN", "IN_PROGRESS", "REOPENED", "CLOSED"}


def _readable_category(value: str) -> str:
    return " ".join(part.capitalize() for part in value.replace("-", "_").split("_") if part)


def _normalize_priority(priority: str | None) -> str:
    upper = (priority or "MEDIUM").upper()
    return upper if upper in VALID_PRIORITIES else "MEDIUM"


def _serialize_ticket(conn: Any, row: dict[str, Any], *, viewer_role: str = "ADMIN") -> dict[str, Any]:
    role = (viewer_role or "ADMIN").upper()
    if role == "STUDENT":
        updates = conn.execute(
            """
            SELECT id, title, message, actor, actor_id, actor_role,
                   old_status, new_status, kind, is_internal, created_at
            FROM ticket_updates
            WHERE ticket_id = ? AND (is_internal = false OR is_internal IS NULL)
            ORDER BY created_at ASC
            """,
            (row["id"],),
        ).fetchall()
    else:
        updates = conn.execute(
            """
            SELECT id, title, message, actor, actor_id, actor_role,
                   old_status, new_status, kind, is_internal, created_at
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

    fb_row = conn.execute(
        """
        SELECT id, rating, comment, created_at
        FROM feedback
        WHERE ticket_id = ?
        ORDER BY created_at DESC LIMIT 1
        """,
        (row["id"],),
    ).fetchone()

    assignment_history = get_assignment_history(conn, row["id"]) if role != "STUDENT" else []

    serialized_updates = []
    for u in updates:
        item = dict(u)
        item["is_internal"] = bool(item.get("is_internal"))
        serialized_updates.append(item)

    ticket_dict = dict(row)
    return {
        "id": ticket_dict["id"],
        "ticket_id": ticket_dict["ticket_id"],
        "submission_group_id": ticket_dict["submission_group_id"],
        "idempotency_key": ticket_dict.get("idempotency_key"),
        "student_user_id": ticket_dict["student_user_id"],
        "title": ticket_dict["title"],
        "summary": ticket_dict["summary"],
        "description": ticket_dict["description"],
        "category": ticket_dict["category"],
        "subcategory": ticket_dict["subcategory"],
        "priority": ticket_dict["priority"],
        "status": ticket_dict["status"],
        "department_id": ticket_dict.get("department_id"),
        "department": ticket_dict["department"],
        "department_key": ticket_dict["department_key"],
        "assigned_staff_id": ticket_dict["assigned_staff_id"],
        "assigned_staff": ticket_dict["assigned_staff"],
        "resolution": ticket_dict["resolution"],
        "requires_human_review": bool(ticket_dict.get("requires_human_review")),
        "response_due_at": ticket_dict.get("response_due_at"),
        "sla_due_at": ticket_dict["sla_due_at"],
        "resolved_at": ticket_dict.get("resolved_at"),
        "is_overdue": is_ticket_overdue(ticket_dict),
        "created_at": ticket_dict["created_at"],
        "updated_at": ticket_dict["updated_at"],
        "ai_prediction": ai_prediction,
        "updates": serialized_updates,
        "assignment_history": assignment_history,
        "feedback": dict(fb_row) if fb_row else None,
    }


def _generate_unique_ticket_id(conn: Any, year: int) -> str:
    for _ in range(10):
        short_num = str(int(uuid4().hex[:4], 16) % 900 + 100)
        candidate = f"UNI-{year}-{short_num}{uuid4().hex[:3].upper()}"
        exists = conn.execute(
            "SELECT id FROM tickets WHERE ticket_id = ?",
            (candidate,),
        ).fetchone()
        if exists is None:
            return candidate
    return f"UNI-{year}-{uuid4().hex[:8].upper()}"


def _create_single_ticket_in_tx(
    conn: Any,
    payload: TicketCreateRequest,
    student_user: dict[str, Any],
    *,
    group_id: str,
    idempotency_key: str | None,
    auto_assign: bool,
    now_dt: datetime,
) -> dict[str, Any]:
    now = now_dt.isoformat()
    priority = _normalize_priority(payload.priority)

    routing = resolve_department_routing(
        conn,
        payload.department_key,
        payload.category,
        strict=False,
    )

    sla = conn.execute(
        "SELECT response_hours, resolution_hours FROM sla_policies WHERE priority = ?",
        (priority,),
    ).fetchone()
    resp_hours = int(sla["response_hours"]) if sla else 24
    res_hours = int(sla["resolution_hours"]) if sla else 72
    response_due_at = (now_dt + timedelta(hours=resp_hours)).isoformat()
    sla_due_at = (now_dt + timedelta(hours=res_hours)).isoformat()

    internal_id = f"tkt-{uuid4().hex[:10]}"
    public_ticket_id = _generate_unique_ticket_id(conn, now_dt.year)
    subcat = payload.subcategory or (
        payload.ai_prediction.get("subcategory") if payload.ai_prediction else None
    )
    summary = (payload.ai_summary or payload.description.strip()[:180]).strip()
    display_category = _readable_category(payload.category)
    ai_human_review = bool(
        payload.requires_human_review
        or (payload.ai_prediction and payload.ai_prediction.get("requires_human_review"))
        or routing["requires_human_review"]
    )

    conn.execute(
        """
        INSERT INTO tickets (
            id, ticket_id, submission_group_id, idempotency_key, student_user_id,
            title, summary, description, category, subcategory, priority, status,
            department_id, department, department_key, assigned_staff_id, assigned_staff,
            resolution, requires_human_review, response_due_at, sla_due_at, resolved_at,
            created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, NULL, ?, ?)
        """,
        (
            internal_id,
            public_ticket_id,
            group_id,
            idempotency_key,
            student_user["id"],
            payload.title.strip(),
            summary,
            payload.description.strip(),
            display_category,
            subcat,
            priority,
            routing["department_id"],
            routing["department_name"],
            routing["department_key"],
            ai_human_review,
            response_due_at,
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
                str(pred.get("recommended_department_key", payload.department_key)),
                json.dumps(pred.get("evidence", [])),
                bool(pred.get("requires_human_review")),
                str(pred.get("analysis_mode", "llm")),
                now,
            ),
        )

    created_msg = "Your concern has been confirmed and added to the student support queue."
    if routing["is_fallback"]:
        created_msg = f"{created_msg} {routing['routing_reason']}"

    conn.execute(
        """
        INSERT INTO ticket_updates (
            id, ticket_id, title, message, actor, actor_id, actor_role,
            old_status, new_status, kind, is_internal, created_at
        ) VALUES (?, ?, 'Concern submitted', ?, ?, ?, 'STUDENT', NULL, 'OPEN', 'created', false, ?)
        """,
        (
            f"upd-{uuid4().hex[:10]}",
            internal_id,
            created_msg,
            student_user["name"],
            student_user["id"],
            now,
        ),
    )

    assigned_staff_id = None
    assigned_staff_name = None
    if auto_assign and payload.auto_assign:
        assign_res = auto_assign_ticket_in_tx(
            conn,
            ticket_internal_id=internal_id,
            public_ticket_id=public_ticket_id,
            department_key=routing["department_key"],
            department_name=routing["department_name"],
            actor_user=student_user,
            now=now,
        )
        assigned_staff_id = assign_res["assigned_staff_id"]
        assigned_staff_name = assign_res["assigned_staff"]

    notify_ticket_created(
        conn,
        ticket_internal_id=internal_id,
        public_ticket_id=public_ticket_id,
        student_user_id=student_user["id"],
        department_name=routing["department_name"],
        assigned_staff_id=assigned_staff_id,
        assigned_staff_name=assigned_staff_name,
        created_at=now,
    )

    row = conn.execute("SELECT * FROM tickets WHERE id = ?", (internal_id,)).fetchone()
    return _serialize_ticket(conn, row, viewer_role=student_user["role"])


def create_ticket(payload: TicketCreateRequest, student_user: dict[str, Any]) -> dict[str, Any]:
    now_dt = datetime.now(timezone.utc)
    idem_key = payload.idempotency_key.strip() if payload.idempotency_key else None
    group_id = (payload.submission_group_id or "").strip() or f"grp-{uuid4().hex[:10]}"

    with get_db() as conn:
        if idem_key:
            existing = conn.execute(
                """
                SELECT * FROM tickets
                WHERE student_user_id = ? AND idempotency_key = ?
                ORDER BY created_at ASC LIMIT 1
                """,
                (student_user["id"], idem_key),
            ).fetchone()
            if existing is not None:
                return _serialize_ticket(conn, existing, viewer_role=student_user["role"])

        created = _create_single_ticket_in_tx(
            conn,
            payload,
            student_user,
            group_id=group_id,
            idempotency_key=idem_key,
            auto_assign=payload.auto_assign,
            now_dt=now_dt,
        )
        conn.commit()
        return created


def create_tickets_batch(
    payload: TicketBatchCreateRequest,
    student_user: dict[str, Any],
) -> dict[str, Any]:
    """
    Create multiple tickets from a single confirmed student submission atomically.
    Prevents partial persistence on failure and enforces idempotency when `idempotency_key` is supplied.
    """
    now_dt = datetime.now(timezone.utc)
    idem_key = payload.idempotency_key.strip() if payload.idempotency_key else None
    group_id = (payload.submission_group_id or "").strip() or f"grp-{uuid4().hex[:10]}"

    with get_db() as conn:
        if idem_key:
            existing_rows = conn.execute(
                """
                SELECT * FROM tickets
                WHERE student_user_id = ? AND idempotency_key = ?
                ORDER BY created_at ASC
                """,
                (student_user["id"], idem_key),
            ).fetchall()
            if existing_rows:
                items = [
                    _serialize_ticket(conn, r, viewer_role=student_user["role"])
                    for r in existing_rows
                ]
                return {
                    "submission_group_id": existing_rows[0]["submission_group_id"],
                    "tickets": items,
                    "items": items,
                    "deduplicated": True,
                }

        created_items: list[dict[str, Any]] = []
        for idx, item in enumerate(payload.concerns):
            created_items.append(
                _create_single_ticket_in_tx(
                    conn,
                    item,
                    student_user,
                    group_id=group_id,
                    idempotency_key=idem_key,
                    auto_assign=payload.auto_assign and item.auto_assign,
                    now_dt=now_dt + timedelta(milliseconds=idx),
                )
            )
        conn.commit()
        return {
            "submission_group_id": group_id,
            "tickets": created_items,
            "items": created_items,
            "deduplicated": False,
        }


def list_student_tickets(student_user_id: str) -> list[dict[str, Any]]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM tickets WHERE student_user_id = ? ORDER BY created_at DESC",
            (student_user_id,),
        ).fetchall()
        return [_serialize_ticket(conn, row, viewer_role="STUDENT") for row in rows]


def list_tickets_for_role(user: dict[str, Any]) -> list[dict[str, Any]]:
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
        return [_serialize_ticket(conn, row, viewer_role=role) for row in rows]


def get_ticket_with_access(ticket_identifier: str, user: dict[str, Any]) -> dict[str, Any] | None:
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

        return _serialize_ticket(conn, row, viewer_role=role)


def assign_ticket_to_staff(
    ticket_identifier: str,
    actor_user: dict[str, Any],
    assign_request: TicketAssignRequest | None = None,
) -> dict[str, Any] | None:
    req = assign_request or TicketAssignRequest()
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM tickets WHERE id = ? OR ticket_id = ?",
            (ticket_identifier, ticket_identifier),
        ).fetchone()
        if row is None:
            return None

        assign_ticket_in_tx(
            conn,
            row,
            actor_user=actor_user,
            target_staff_id=req.staff_id,
            unassign=req.unassign,
            reason=req.reason,
            allow_cross_department=req.allow_cross_department,
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM tickets WHERE id = ?", (row["id"],)).fetchone()
        return _serialize_ticket(conn, updated, viewer_role=actor_user["role"])


def add_ticket_update(
    ticket_identifier: str,
    payload: TicketUpdateActionRequest,
    actor_user: dict[str, Any],
) -> dict[str, Any] | None:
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

        if role == "STUDENT" and payload.is_internal:
            raise PermissionError("Students cannot create internal staff notes.")

        old_status = row["status"]
        kind = (payload.kind or "update").strip().lower()
        target_status = payload.status.strip().upper() if payload.status else None

        if role == "STUDENT":
            if kind == "reopen" or target_status == "REOPENED":
                target_status = "REOPENED"
            elif kind == "close" or target_status == "CLOSED":
                target_status = "CLOSED"
            elif target_status is None and old_status == "WAITING_FOR_STUDENT":
                target_status = "IN_PROGRESS" if row["assigned_staff_id"] else "OPEN"
            elif target_status is not None and target_status not in STUDENT_ALLOWED_TARGET_STATUSES:
                raise PermissionError(
                    f"Students cannot set ticket status to '{target_status}'."
                )

            if kind in {"resolved", "request"}:
                raise PermissionError(
                    "Only support staff or administrators can mark requests resolved or request information."
                )
        else:
            if kind == "resolved" and target_status is None:
                target_status = "RESOLVED"
            elif kind == "request" and target_status is None:
                target_status = "WAITING_FOR_STUDENT"
            elif kind == "reopen" and target_status is None:
                target_status = "REOPENED"
            elif kind == "close" and target_status is None:
                target_status = "CLOSED"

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
        resolved_at = row.get("resolved_at")
        if kind == "resolved" or new_status == "RESOLVED":
            resolution = payload.message.strip()
            resolved_at = now
        elif new_status == "CLOSED" and not resolved_at:
            resolved_at = now
        elif new_status == "REOPENED":
            resolved_at = None

        conn.execute(
            """
            UPDATE tickets
            SET status = ?, resolution = ?, resolved_at = ?, updated_at = ?
            WHERE id = ?
            """,
            (new_status, resolution, resolved_at, now, row["id"]),
        )

        if payload.is_internal:
            title = "Internal staff note"
            notif_type = "internal"
        elif kind == "request" or new_status == "WAITING_FOR_STUDENT":
            title = "More information requested"
            notif_type = "request"
        elif kind == "resolved" or new_status == "RESOLVED":
            title = "Request resolved"
            notif_type = "resolved"
        elif kind == "reopen" or new_status == "REOPENED":
            title = "Request reopened"
            notif_type = "reopened"
        elif kind == "close" or new_status == "CLOSED":
            title = "Request closed"
            notif_type = "closed"
        elif role == "STUDENT":
            title = "Student response added"
            notif_type = "response"
        else:
            title = "Support team update"
            notif_type = "update"

        update_id = f"upd-{uuid4().hex[:10]}"
        conn.execute(
            """
            INSERT INTO ticket_updates (
                id, ticket_id, title, message, actor, actor_id, actor_role,
                old_status, new_status, kind, is_internal, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                update_id,
                row["id"],
                title,
                payload.message.strip(),
                actor_user["name"],
                actor_user["id"],
                role,
                old_status,
                new_status,
                kind,
                bool(payload.is_internal),
                now,
            ),
        )

        notify_ticket_update(
            conn,
            update_id=update_id,
            public_ticket_id=row["ticket_id"],
            student_user_id=row["student_user_id"],
            assigned_staff_id=row["assigned_staff_id"],
            actor_id=actor_user["id"],
            actor_role=role,
            title=title,
            message=payload.message.strip(),
            notif_type=notif_type,
            is_internal=bool(payload.is_internal),
            created_at=now,
        )

        conn.commit()
        updated = conn.execute("SELECT * FROM tickets WHERE id = ?", (row["id"],)).fetchone()
        return _serialize_ticket(conn, updated, viewer_role=role)


def patch_ticket_metadata(
    ticket_identifier: str,
    payload: TicketMetadataPatchRequest,
    actor_user: dict[str, Any],
) -> dict[str, Any] | None:
    """Allow authorized staff/admin to override AI-recommended priority, category, or department."""
    now_dt = datetime.now(timezone.utc)
    now = now_dt.isoformat()
    role = actor_user["role"].upper()
    if role not in {"STAFF", "ADMIN"}:
        raise PermissionError("Only staff or administrators can modify ticket classification.")

    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM tickets WHERE id = ? OR ticket_id = ?",
            (ticket_identifier, ticket_identifier),
        ).fetchone()
        if row is None:
            return None

        if role == "STAFF" and row["department_key"] != actor_user.get("department_key"):
            raise PermissionError("Cannot modify tickets outside your department.")

        changes: list[str] = []
        new_priority = row["priority"]
        new_response_due = row.get("response_due_at")
        new_sla_due = row["sla_due_at"]

        if payload.priority is not None:
            cand_prio = payload.priority.strip().upper()
            if cand_prio not in VALID_PRIORITIES:
                raise ValueError(f"Invalid priority '{payload.priority}'.")
            if cand_prio != row["priority"]:
                changes.append(f"priority {row['priority']} -> {cand_prio}")
                new_priority = cand_prio
                sla = conn.execute(
                    "SELECT response_hours, resolution_hours FROM sla_policies WHERE priority = ?",
                    (new_priority,),
                ).fetchone()
                if sla:
                    new_response_due = (now_dt + timedelta(hours=int(sla["response_hours"]))).isoformat()
                    new_sla_due = (now_dt + timedelta(hours=int(sla["resolution_hours"]))).isoformat()

        new_category = row["category"]
        if payload.category is not None and payload.category.strip():
            cand_cat = _readable_category(payload.category.strip())
            if cand_cat != row["category"]:
                changes.append(f"category '{row['category']}' -> '{cand_cat}'")
                new_category = cand_cat

        new_subcat = payload.subcategory if payload.subcategory is not None else row["subcategory"]

        new_dept_id = row.get("department_id")
        new_dept_name = row["department"]
        new_dept_key = row["department_key"]
        new_assigned_staff_id = row["assigned_staff_id"]
        new_assigned_staff = row["assigned_staff"]

        if payload.department_key is not None and payload.department_key.strip():
            routing = resolve_department_routing(
                conn,
                payload.department_key.strip(),
                strict=True,
            )
            if routing["department_key"] != row["department_key"]:
                if role == "STAFF":
                    raise PermissionError("Only administrators can re-route tickets to another department.")
                changes.append(f"department '{row['department']}' -> '{routing['department_name']}'")
                new_dept_id = routing["department_id"]
                new_dept_name = routing["department_name"]
                new_dept_key = routing["department_key"]
                # Clear assignee from old department when re-routing
                new_assigned_staff_id = None
                new_assigned_staff = None

        if not changes and new_subcat == row["subcategory"]:
            return _serialize_ticket(conn, row, viewer_role=role)

        conn.execute(
            """
            UPDATE tickets
            SET priority = ?, category = ?, subcategory = ?,
                department_id = ?, department = ?, department_key = ?,
                assigned_staff_id = ?, assigned_staff = ?,
                response_due_at = ?, sla_due_at = ?, updated_at = ?
            WHERE id = ?
            """,
            (
                new_priority,
                new_category,
                new_subcat,
                new_dept_id,
                new_dept_name,
                new_dept_key,
                new_assigned_staff_id,
                new_assigned_staff,
                new_response_due,
                new_sla_due,
                now,
                row["id"],
            ),
        )

        note = f"Updated {', '.join(changes)}." if changes else "Updated ticket details."
        if payload.reason.strip():
            note = f"{note} Reason: {payload.reason.strip()}"

        update_id = f"upd-{uuid4().hex[:10]}"
        conn.execute(
            """
            INSERT INTO ticket_updates (
                id, ticket_id, title, message, actor, actor_id, actor_role,
                old_status, new_status, kind, is_internal, created_at
            ) VALUES (?, ?, 'Ticket details reviewed', ?, ?, ?, ?, ?, ?, 'update', false, ?)
            """,
            (
                update_id,
                row["id"],
                note,
                actor_user["name"],
                actor_user["id"],
                role,
                row["status"],
                row["status"],
                now,
            ),
        )

        notify_ticket_update(
            conn,
            update_id=update_id,
            public_ticket_id=row["ticket_id"],
            student_user_id=row["student_user_id"],
            assigned_staff_id=new_assigned_staff_id,
            actor_id=actor_user["id"],
            actor_role=role,
            title="Ticket details updated",
            message=note,
            notif_type="update",
            is_internal=False,
            created_at=now,
        )

        conn.commit()
        updated = conn.execute("SELECT * FROM tickets WHERE id = ?", (row["id"],)).fetchone()
        return _serialize_ticket(conn, updated, viewer_role=role)


def add_ticket_feedback(
    ticket_identifier: str,
    payload: TicketFeedbackRequest,
    student_user: dict[str, Any],
) -> dict[str, Any] | None:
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
        if row["status"] not in {"RESOLVED", "CLOSED"}:
            raise ValueError("Feedback can be submitted once the ticket is resolved or closed.")

        existing = conn.execute(
            "SELECT id FROM feedback WHERE ticket_id = ? AND student_user_id = ?",
            (row["id"], student_user["id"]),
        ).fetchone()
        if existing is not None:
            conn.execute(
                "UPDATE feedback SET rating = ?, comment = ?, created_at = ? WHERE id = ?",
                (payload.rating, payload.comment.strip(), now, existing["id"]),
            )
            fb_id = existing["id"]
        else:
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
