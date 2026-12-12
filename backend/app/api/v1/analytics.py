from fastapi import APIRouter, Depends

from app.core.dependencies import require_roles
from app.database.connection import get_db

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/summary")
def analytics_summary(_user: dict = Depends(require_roles("STAFF", "ADMIN"))):
    with get_db() as conn:
        total = conn.execute("SELECT COUNT(*) FROM tickets").fetchone()[0]
        by_status = dict(
            conn.execute(
                "SELECT status, COUNT(*) FROM tickets GROUP BY status"
            ).fetchall()
        )
        by_priority = dict(
            conn.execute(
                "SELECT priority, COUNT(*) FROM tickets GROUP BY priority"
            ).fetchall()
        )
        by_department = [
            {"department_key": r[0], "department": r[1], "count": r[2]}
            for r in conn.execute(
                """
                SELECT department_key, department, COUNT(*)
                FROM tickets
                GROUP BY department_key, department
                ORDER BY COUNT(*) DESC
                """
            ).fetchall()
        ]

    resolved = by_status.get("RESOLVED", 0) + by_status.get("CLOSED", 0)
    return {
        "total_tickets": total,
        "open_tickets": total - resolved,
        "resolved_tickets": resolved,
        "by_status": by_status,
        "by_priority": by_priority,
        "by_department": by_department,
    }
