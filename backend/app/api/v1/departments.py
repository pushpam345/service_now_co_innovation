from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.dependencies import require_roles
from app.database.connection import get_db
from app.schemas.tickets import DepartmentCreateRequest, DepartmentPatchRequest

router = APIRouter(prefix="/api/departments", tags=["Departments"])


@router.get("")
def list_departments(include_inactive: bool = Query(default=False)):
    with get_db() as conn:
        query = (
            "SELECT * FROM departments ORDER BY id ASC"
            if include_inactive
            else "SELECT * FROM departments WHERE is_active = true ORDER BY id ASC"
        )
        depts = conn.execute(query).fetchall()
        counts = dict(
            conn.execute(
                """
                SELECT department_key, COUNT(*)
                FROM tickets
                WHERE status NOT IN ('RESOLVED', 'CLOSED')
                GROUP BY department_key
                """
            ).fetchall()
        )
    return {
        "departments": [
            {
                "id": d["id"],
                "key": d["key"],
                "name": d["name"],
                "category": d["category"],
                "description": d["description"],
                "wait_days": d["wait_days"],
                "is_active": bool(d["is_active"]),
                "openTickets": counts.get(d["key"], 0),
            }
            for d in depts
        ]
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreateRequest,
    _admin: dict = Depends(require_roles("ADMIN")),
):
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        exists = conn.execute(
            "SELECT id FROM departments WHERE key = ?", (payload.key.strip(),)
        ).fetchone()
        if exists:
            raise HTTPException(
                status_code=400, detail="Department key already exists."
            )
        conn.execute(
            """
            INSERT INTO departments (key, name, category, description, wait_days, is_active, created_at)
            VALUES (?, ?, ?, ?, ?, true, ?)
            """,
            (
                payload.key.strip(),
                payload.name.strip(),
                payload.category.strip(),
                payload.description.strip(),
                payload.wait_days,
                now,
            ),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM departments WHERE key = ?", (payload.key.strip(),)
        ).fetchone()
    return dict(row)


@router.patch("/{department_id}")
def update_department(
    department_id: int,
    payload: DepartmentPatchRequest,
    _admin: dict = Depends(require_roles("ADMIN")),
):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    clauses = []
    values = []
    for key in ("name", "category", "description", "wait_days", "is_active"):
        if key in updates and updates[key] is not None:
            val = bool(updates[key]) if key == "is_active" else updates[key]
            clauses.append(f"{key} = ?")
            values.append(val)

    values.append(department_id)
    with get_db() as conn:
        cur = conn.execute(
            f"UPDATE departments SET {', '.join(clauses)} WHERE id = ?",
            values,
        )
        conn.commit()
        if cur.rowcount == 0:
            raise HTTPException(status_code=404, detail="Department not found.")
        row = conn.execute(
            "SELECT * FROM departments WHERE id = ?", (department_id,)
        ).fetchone()
    return dict(row)
