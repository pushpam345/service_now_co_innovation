"""Database-derived analytics and SLA policy service (Student 5)."""

from datetime import datetime, timezone
from typing import Any

from app.database.connection import get_db

RESOLVED_STATUSES = {"RESOLVED", "CLOSED"}
OPEN_STATUSES = {"OPEN", "REOPENED"}
PENDING_STATUSES = {"ASSIGNED", "IN_PROGRESS", "WAITING_FOR_STUDENT"}


def _parse_iso(ts: str | None) -> datetime | None:
    if not ts:
        return None
    try:
        dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt
    except Exception:
        return None


def is_ticket_overdue(ticket: dict[str, Any], now: datetime | None = None) -> bool:
    status = str(ticket.get("status") or "").upper()
    if status in RESOLVED_STATUSES:
        return False
    due_dt = _parse_iso(ticket.get("sla_due_at"))
    if due_dt is None:
        return False
    ref = now or datetime.now(timezone.utc)
    return ref > due_dt


def _month_buckets(now: datetime, months: int = 6) -> list[tuple[int, int, str]]:
    buckets: list[tuple[int, int, str]] = []
    year = now.year
    month = now.month
    for _ in range(months):
        dt = datetime(year, month, 1, tzinfo=timezone.utc)
        buckets.append((year, month, dt.strftime("%b")))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    buckets.reverse()
    return buckets


def compute_analytics_summary(
    actor_user: dict[str, Any],
    *,
    now: datetime | None = None,
) -> dict[str, Any]:
    """Compute all analytics metrics exclusively from persisted database records."""
    ref_now = now or datetime.now(timezone.utc)
    role = actor_user["role"].upper()
    dept_filter = actor_user.get("department_key") if role == "STAFF" else None

    with get_db() as conn:
        if dept_filter:
            tickets = [
                dict(r)
                for r in conn.execute(
                    "SELECT * FROM tickets WHERE department_key = ?",
                    (dept_filter,),
                ).fetchall()
            ]
            fb_rows = conn.execute(
                """
                SELECT f.rating
                FROM feedback f
                JOIN tickets t ON t.id = f.ticket_id
                WHERE t.department_key = ?
                """,
                (dept_filter,),
            ).fetchall()
        else:
            tickets = [dict(r) for r in conn.execute("SELECT * FROM tickets").fetchall()]
            fb_rows = conn.execute("SELECT rating FROM feedback").fetchall()

        sla_rows = conn.execute(
            "SELECT priority, response_hours, resolution_hours, policy_source FROM sla_policies"
        ).fetchall()

    total_tickets = len(tickets)
    by_status: dict[str, int] = {}
    by_priority: dict[str, int] = {"URGENT": 0, "HIGH": 0, "MEDIUM": 0, "LOW": 0}
    dept_map: dict[str, dict[str, Any]] = {}
    category_counts: dict[str, int] = {}

    open_count = 0
    pending_count = 0
    resolved_count = 0
    unassigned_count = 0
    overdue_ids: list[str] = []
    resolution_hours_samples: list[float] = []

    buckets = _month_buckets(ref_now, months=6)
    trend_counts: dict[tuple[int, int], int] = {(y, m): 0 for y, m, _ in buckets}

    for t in tickets:
        status = str(t.get("status") or "OPEN").upper()
        priority = str(t.get("priority") or "MEDIUM").upper()
        dept_key = t.get("department_key") or "unassigned"
        dept_name = t.get("department") or dept_key
        cat = t.get("category") or "General"

        by_status[status] = by_status.get(status, 0) + 1
        by_priority[priority] = by_priority.get(priority, 0) + 1
        category_counts[cat] = category_counts.get(cat, 0) + 1

        if status in RESOLVED_STATUSES:
            resolved_count += 1
            created_dt = _parse_iso(t.get("created_at"))
            completed_dt = _parse_iso(t.get("resolved_at") or t.get("updated_at"))
            if created_dt and completed_dt and completed_dt >= created_dt:
                resolution_hours_samples.append(
                    (completed_dt - created_dt).total_seconds() / 3600.0
                )
        elif status in PENDING_STATUSES:
            pending_count += 1
        else:
            open_count += 1

        if status not in RESOLVED_STATUSES and not t.get("assigned_staff_id"):
            unassigned_count += 1

        overdue = is_ticket_overdue(t, ref_now)
        if overdue:
            overdue_ids.append(t["ticket_id"])

        dept_entry = dept_map.setdefault(
            dept_key,
            {
                "department_key": dept_key,
                "department": dept_name,
                "count": 0,
                "open_count": 0,
                "unassigned_count": 0,
                "overdue_count": 0,
            },
        )
        dept_entry["count"] += 1
        if status not in RESOLVED_STATUSES:
            dept_entry["open_count"] += 1
            if not t.get("assigned_staff_id"):
                dept_entry["unassigned_count"] += 1
        if overdue:
            dept_entry["overdue_count"] += 1

        created_dt = _parse_iso(t.get("created_at"))
        if created_dt:
            ym = (created_dt.year, created_dt.month)
            if ym in trend_counts:
                trend_counts[ym] += 1

    avg_resolution_hours: float | None = (
        round(sum(resolution_hours_samples) / len(resolution_hours_samples), 2)
        if resolution_hours_samples
        else None
    )

    ratings = [int(r["rating"]) for r in fb_rows]
    avg_rating: float | None = (
        round(sum(ratings) / len(ratings), 2) if ratings else None
    )

    by_department = sorted(
        dept_map.values(),
        key=lambda item: (-item["count"], item["department"]),
    )
    recurring_categories = [
        {"category": k, "count": v}
        for k, v in sorted(category_counts.items(), key=lambda kv: (-kv[1], kv[0]))
    ]
    trends = [
        {"year": y, "month": label, "tickets": trend_counts[(y, m)]}
        for y, m, label in buckets
    ]

    sla_policies = [
        {
            "priority": r["priority"],
            "response_hours": int(r["response_hours"]),
            "resolution_hours": int(r["resolution_hours"]),
            "policy_source": r.get("policy_source") or "demonstration_default",
        }
        for r in sla_rows
    ]

    return {
        "total_tickets": total_tickets,
        "open_tickets": open_count,
        "pending_tickets": pending_count,
        "resolved_tickets": resolved_count,
        "unassigned_tickets": unassigned_count,
        "overdue_tickets": len(overdue_ids),
        "overdue_ticket_ids": overdue_ids,
        "average_resolution_hours": avg_resolution_hours,
        "by_status": by_status,
        "by_priority": by_priority,
        "by_department": by_department,
        "trends": trends,
        "recurring_categories": recurring_categories,
        "feedback_summary": {
            "count": len(ratings),
            "average_rating": avg_rating,
        },
        "sla_policies": sla_policies,
        "sla_notice": "SLA targets marked 'demonstration_default' are configurable demonstration defaults, not official university policy.",
        "data_source": "database",
    }


def list_sla_policies() -> dict[str, Any]:
    with get_db() as conn:
        rows = conn.execute(
            "SELECT priority, response_hours, resolution_hours, policy_source FROM sla_policies"
        ).fetchall()
    order = {"URGENT": 0, "HIGH": 1, "MEDIUM": 2, "LOW": 3}
    items = sorted(
        [
            {
                "priority": r["priority"],
                "response_hours": int(r["response_hours"]),
                "resolution_hours": int(r["resolution_hours"]),
                "policy_source": r.get("policy_source") or "demonstration_default",
            }
            for r in rows
        ],
        key=lambda item: order.get(item["priority"], 99),
    )
    return {
        "policies": items,
        "notice": "Default SLA targets are demonstration defaults and can be configured by administrators.",
    }


def update_sla_policy(
    priority: str,
    response_hours: int,
    resolution_hours: int,
) -> dict[str, Any]:
    prio = priority.strip().upper()
    if prio not in {"LOW", "MEDIUM", "HIGH", "URGENT"}:
        raise ValueError(f"Unsupported priority '{priority}'.")
    if response_hours <= 0 or resolution_hours <= 0:
        raise ValueError("SLA hours must be positive integers.")
    if response_hours > resolution_hours:
        raise ValueError("Response hours cannot exceed resolution hours.")

    with get_db() as conn:
        existing = conn.execute(
            "SELECT priority FROM sla_policies WHERE priority = ?",
            (prio,),
        ).fetchone()
        if existing is None:
            conn.execute(
                """
                INSERT INTO sla_policies (priority, response_hours, resolution_hours, policy_source)
                VALUES (?, ?, ?, 'configured')
                """,
                (prio, response_hours, resolution_hours),
            )
        else:
            conn.execute(
                """
                UPDATE sla_policies
                SET response_hours = ?, resolution_hours = ?, policy_source = 'configured'
                WHERE priority = ?
                """,
                (response_hours, resolution_hours, prio),
            )
        conn.commit()
    return {
        "priority": prio,
        "response_hours": response_hours,
        "resolution_hours": resolution_hours,
        "policy_source": "configured",
    }
