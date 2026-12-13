"""Staff assignment and workload service (Student 5)."""

from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from app.database.connection import get_db
from app.services.notification_service import notify_ticket_assigned

ACTIVE_LOAD_STATUSES = ("OPEN", "ASSIGNED", "IN_PROGRESS", "WAITING_FOR_STUDENT", "REOPENED")


def calculate_department_staff_workloads(
    conn: Any,
    department_key: str | None = None,
) -> list[dict[str, Any]]:
    """
    Calculate active ticket workload for real, active STAFF users from the database.
    Never fabricates staff or workload numbers.
    """
    params: tuple[Any, ...] = ()
    dept_clause = ""
    if department_key:
        dept_clause = "AND lower(u.department_key) = ?"
        params = (department_key.strip().lower(),)

    staff_rows = conn.execute(
        f"""
        SELECT u.id, u.name, u.email, u.department, u.department_key, u.staff_title, u.created_at
        FROM users u
        WHERE upper(u.role) = 'STAFF'
          AND u.is_active = true
          {dept_clause}
        ORDER BY u.created_at ASC, u.id ASC
        """,
        params,
    ).fetchall()

    if not staff_rows:
        return []

    workload_rows = conn.execute(
        """
        SELECT assigned_staff_id, COUNT(*) AS open_count
        FROM tickets
        WHERE assigned_staff_id IS NOT NULL
          AND status NOT IN ('RESOLVED', 'CLOSED')
        GROUP BY assigned_staff_id
        """
    ).fetchall()
    open_counts = {r["assigned_staff_id"]: int(r["open_count"]) for r in workload_rows}

    total_rows = conn.execute(
        """
        SELECT assigned_staff_id, COUNT(*) AS total_count
        FROM tickets
        WHERE assigned_staff_id IS NOT NULL
        GROUP BY assigned_staff_id
        """
    ).fetchall()
    total_counts = {r["assigned_staff_id"]: int(r["total_count"]) for r in total_rows}

    enriched = []
    for staff in staff_rows:
        sid = staff["id"]
        enriched.append(
            {
                "id": sid,
                "name": staff["name"],
                "email": staff["email"],
                "department": staff["department"],
                "department_key": staff["department_key"],
                "staff_title": staff["staff_title"],
                "open_tickets": open_counts.get(sid, 0),
                "total_tickets": total_counts.get(sid, 0),
            }
        )

    enriched.sort(key=lambda item: (item["open_tickets"], item["total_tickets"], item["id"]))
    return enriched


def list_eligible_staff_for_user(
    actor_user: dict[str, Any],
    department_key: str | None = None,
) -> list[dict[str, Any]]:
    role = actor_user["role"].upper()
    if role == "STAFF":
        staff_dept = actor_user.get("department_key")
        if department_key and staff_dept != department_key:
            raise PermissionError("Cannot view staff workload outside your department.")
        effective_dept = staff_dept
    elif role == "ADMIN":
        effective_dept = department_key
    else:
        raise PermissionError("Only staff or administrators can view staff workloads.")

    with get_db() as conn:
        return calculate_department_staff_workloads(conn, effective_dept)


def _record_assignment_history(
    conn: Any,
    *,
    ticket_internal_id: str,
    department_key: str,
    previous_staff_id: str | None,
    previous_staff_name: str | None,
    assigned_staff_id: str | None,
    assigned_staff_name: str | None,
    assigned_by_id: str,
    assigned_by_name: str,
    assigned_by_role: str,
    assignment_mode: str,
    reason: str,
    created_at: str,
) -> str:
    assignment_id = f"asgn-{uuid4().hex[:10]}"
    conn.execute(
        """
        INSERT INTO ticket_assignments (
            id, ticket_id, department_key, previous_staff_id, previous_staff_name,
            assigned_staff_id, assigned_staff_name, assigned_by_id, assigned_by_name,
            assigned_by_role, assignment_mode, reason, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            assignment_id,
            ticket_internal_id,
            department_key,
            previous_staff_id,
            previous_staff_name,
            assigned_staff_id,
            assigned_staff_name,
            assigned_by_id,
            assigned_by_name,
            assigned_by_role,
            assignment_mode,
            reason,
            created_at,
        ),
    )
    return assignment_id


def auto_assign_ticket_in_tx(
    conn: Any,
    *,
    ticket_internal_id: str,
    public_ticket_id: str,
    department_key: str,
    department_name: str,
    actor_user: dict[str, Any],
    now: str,
) -> dict[str, Any]:
    """
    Attempt automatic workload-based assignment inside an active DB transaction.
    If no eligible active staff exist for `department_key`, leaves the ticket
    in the department's unassigned queue and records that decision in `ticket_assignments`.
    """
    candidates = (
        calculate_department_staff_workloads(conn, department_key)
        if department_key and department_key != "unassigned"
        else []
    )

    if not candidates:
        _record_assignment_history(
            conn,
            ticket_internal_id=ticket_internal_id,
            department_key=department_key,
            previous_staff_id=None,
            previous_staff_name=None,
            assigned_staff_id=None,
            assigned_staff_name=None,
            assigned_by_id=actor_user["id"],
            assigned_by_name="CampusFlow Auto-Router",
            assigned_by_role="SYSTEM",
            assignment_mode="unassigned_queue",
            reason=f"No active staff available in {department_name}; queued for department/admin pickup.",
            created_at=now,
        )
        return {
            "assigned": False,
            "assigned_staff_id": None,
            "assigned_staff": None,
            "status": "OPEN",
        }

    chosen = candidates[0]
    conn.execute(
        """
        UPDATE tickets
        SET assigned_staff_id = ?, assigned_staff = ?, status = 'ASSIGNED', updated_at = ?
        WHERE id = ?
        """,
        (chosen["id"], chosen["name"], now, ticket_internal_id),
    )
    conn.execute(
        """
        INSERT INTO ticket_updates (
            id, ticket_id, title, message, actor, actor_id, actor_role,
            old_status, new_status, kind, is_internal, created_at
        ) VALUES (?, ?, 'Assigned to staff', ?, 'CampusFlow Auto-Assignment', ?, 'SYSTEM', 'OPEN', 'ASSIGNED', 'assigned', false, ?)
        """,
        (
            f"upd-{uuid4().hex[:10]}",
            ticket_internal_id,
            f"Automatically assigned to {chosen['name']} based on department match and active workload ({chosen['open_tickets']} open).",
            actor_user["id"],
            now,
        ),
    )
    _record_assignment_history(
        conn,
        ticket_internal_id=ticket_internal_id,
        department_key=department_key,
        previous_staff_id=None,
        previous_staff_name=None,
        assigned_staff_id=chosen["id"],
        assigned_staff_name=chosen["name"],
        assigned_by_id=actor_user["id"],
        assigned_by_name="CampusFlow Auto-Assignment",
        assigned_by_role="SYSTEM",
        assignment_mode="auto",
        reason=f"Lowest active workload in {department_name} ({chosen['open_tickets']} open).",
        created_at=now,
    )
    return {
        "assigned": True,
        "assigned_staff_id": chosen["id"],
        "assigned_staff": chosen["name"],
        "status": "ASSIGNED",
        "public_ticket_id": public_ticket_id,
    }


def assign_ticket_in_tx(
    conn: Any,
    ticket_row: dict[str, Any],
    *,
    actor_user: dict[str, Any],
    target_staff_id: str | None = None,
    unassign: bool = False,
    reason: str = "",
    allow_cross_department: bool = False,
    now: str | None = None,
) -> dict[str, Any]:
    """
    Perform authorized manual/self assignment, reassignment, or unassignment.
    Enforces department boundaries and persists history + timeline update + notifications.
    """
    ts = now or datetime.now(timezone.utc).isoformat()
    actor_role = actor_user["role"].upper()
    if actor_role not in {"STAFF", "ADMIN"}:
        raise PermissionError("Only staff or administrators can assign tickets.")

    if actor_role == "STAFF" and ticket_row["department_key"] != actor_user.get("department_key"):
        raise PermissionError("Cannot assign or modify tickets outside your department.")

    prev_staff_id = ticket_row["assigned_staff_id"]
    prev_staff_name = ticket_row["assigned_staff"]
    old_status = ticket_row["status"]

    if unassign:
        new_staff_id = None
        new_staff_name = None
        new_status = "OPEN" if old_status == "ASSIGNED" else old_status
        mode = "unassigned_queue"
        update_title = "Returned to unassigned queue"
        update_msg = reason.strip() or f"{actor_user['name']} returned this request to the department queue."
    else:
        chosen_id = (target_staff_id or actor_user["id"]).strip()
        target_row = conn.execute(
            "SELECT * FROM users WHERE id = ? AND is_active = true",
            (chosen_id,),
        ).fetchone()
        if target_row is None:
            raise ValueError("Target staff user was not found or is inactive.")

        target_role = target_row["role"].upper()
        if target_role not in {"STAFF", "ADMIN"}:
            raise ValueError("Tickets can only be assigned to active staff or admin users.")

        if actor_role == "STAFF":
            if target_row["department_key"] != ticket_row["department_key"]:
                raise PermissionError("Cannot assign a ticket to staff outside the ticket's department.")
        elif actor_role == "ADMIN":
            if (
                target_role == "STAFF"
                and target_row["department_key"] != ticket_row["department_key"]
                and not allow_cross_department
            ):
                raise ValueError(
                    "Selected staff member belongs to a different department. "
                    "Re-route the ticket department or explicitly confirm cross-department assignment."
                )

        new_staff_id = target_row["id"]
        new_staff_name = target_row["name"]
        new_status = "ASSIGNED" if old_status in {"OPEN", "REOPENED"} else old_status
        mode = "self" if new_staff_id == actor_user["id"] else "manual"
        update_title = "Request reassigned" if prev_staff_id and prev_staff_id != new_staff_id else "Request assigned"
        update_msg = (
            reason.strip()
            or (
                f"This request was reassigned from {prev_staff_name} to {new_staff_name}."
                if prev_staff_id and prev_staff_id != new_staff_id
                else f"This request is now being handled by {new_staff_name}."
            )
        )

    conn.execute(
        """
        UPDATE tickets
        SET assigned_staff_id = ?, assigned_staff = ?, status = ?, updated_at = ?
        WHERE id = ?
        """,
        (new_staff_id, new_staff_name, new_status, ts, ticket_row["id"]),
    )

    conn.execute(
        """
        INSERT INTO ticket_updates (
            id, ticket_id, title, message, actor, actor_id, actor_role,
            old_status, new_status, kind, is_internal, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'assigned', false, ?)
        """,
        (
            f"upd-{uuid4().hex[:10]}",
            ticket_row["id"],
            update_title,
            update_msg,
            actor_user["name"],
            actor_user["id"],
            actor_role,
            old_status,
            new_status,
            ts,
        ),
    )

    assignment_id = _record_assignment_history(
        conn,
        ticket_internal_id=ticket_row["id"],
        department_key=ticket_row["department_key"],
        previous_staff_id=prev_staff_id,
        previous_staff_name=prev_staff_name,
        assigned_staff_id=new_staff_id,
        assigned_staff_name=new_staff_name,
        assigned_by_id=actor_user["id"],
        assigned_by_name=actor_user["name"],
        assigned_by_role=actor_role,
        assignment_mode=mode,
        reason=reason.strip() or update_msg,
        created_at=ts,
    )

    notify_ticket_assigned(
        conn,
        assignment_id=assignment_id,
        public_ticket_id=ticket_row["ticket_id"],
        student_user_id=ticket_row["student_user_id"],
        new_staff_id=new_staff_id,
        new_staff_name=new_staff_name,
        previous_staff_id=prev_staff_id,
        actor_id=actor_user["id"],
        created_at=ts,
    )
    return {
        "assignment_id": assignment_id,
        "assigned_staff_id": new_staff_id,
        "assigned_staff": new_staff_name,
        "status": new_status,
    }


def get_assignment_history(conn: Any, ticket_internal_id: str) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT id, ticket_id, department_key, previous_staff_id, previous_staff_name,
               assigned_staff_id, assigned_staff_name, assigned_by_id, assigned_by_name,
               assigned_by_role, assignment_mode, reason, created_at
        FROM ticket_assignments
        WHERE ticket_id = ?
        ORDER BY created_at ASC
        """,
        (ticket_internal_id,),
    ).fetchall()
    return [dict(r) for r in rows]
