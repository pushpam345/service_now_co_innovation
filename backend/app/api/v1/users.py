from datetime import datetime, timezone
import re
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.dependencies import get_current_user, require_roles, serialize_user
from app.core.security import hash_password
from app.database.connection import get_db
from app.schemas.auth import StaffCreateRequest, UserProfileUpdate
from app.schemas.tickets import UserAdminPatchRequest

router = APIRouter(prefix="/api/users", tags=["Users"])

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


@router.get("/me")
def get_me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}


@router.patch("/me")
def update_me(
    payload: UserProfileUpdate,
    current_user: dict = Depends(get_current_user),
):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        return {"user": current_user}

    allowed_cols = {
        "name": updates.get("name"),
        "phone": updates.get("phone"),
        "programme": updates.get("programme"),
        "year": updates.get("year"),
        "department": updates.get("department"),
    }
    set_clauses = []
    values = []
    for col, val in allowed_cols.items():
        if val is not None:
            set_clauses.append(f"{col} = ?")
            values.append(val.strip() if isinstance(val, str) else val)

    if set_clauses:
        values.append(current_user["id"])
        with get_db() as conn:
            conn.execute(
                f"UPDATE users SET {', '.join(set_clauses)} WHERE id = ?",
                values,
            )
            conn.commit()
            row = conn.execute(
                "SELECT * FROM users WHERE id = ?", (current_user["id"],)
            ).fetchone()
            return {"user": serialize_user(row)}

    return {"user": current_user}


@router.get("")
def list_users(
    role: str | None = Query(default=None),
    department_key: str | None = Query(default=None),
    _admin: dict = Depends(require_roles("ADMIN")),
):
    clauses = []
    params = []
    if role:
        clauses.append("upper(role) = ?")
        params.append(role.strip().upper())
    if department_key:
        clauses.append("lower(department_key) = ?")
        params.append(department_key.strip().lower())

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    with get_db() as conn:
        rows = conn.execute(
            f"SELECT * FROM users {where_sql} ORDER BY role ASC, created_at DESC",
            tuple(params),
        ).fetchall()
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
    users = []
    for r in rows:
        item = serialize_user(r)
        item["open_tickets"] = open_counts.get(item["id"], 0)
        users.append(item)
    return {"users": users}


@router.post("/staff", status_code=status.HTTP_201_CREATED)
@router.post("", status_code=status.HTTP_201_CREATED)
def create_staff_user(
    payload: StaffCreateRequest,
    _admin: dict = Depends(require_roles("ADMIN")),
):
    """Register a new STAFF or ADMIN account (administrator-only)."""
    name = payload.name.strip()
    if not name:
        raise HTTPException(status_code=400, detail="Full name is required.")

    email = payload.email.strip().lower()
    if not EMAIL_REGEX.match(email):
        raise HTTPException(status_code=400, detail="Enter a valid email address.")

    target_role = (payload.role or "STAFF").strip().upper()
    if target_role not in {"STAFF", "ADMIN"}:
        raise HTTPException(
            status_code=400,
            detail="Staff registration only supports STAFF or ADMIN roles.",
        )

    staff_title = (payload.staff_title or "").strip() or (
        "System Administrator" if target_role == "ADMIN" else "Student Support Officer"
    )
    phone = (payload.phone or "").strip()
    now = datetime.now(timezone.utc).isoformat()
    prefix = "admin" if target_role == "ADMIN" else "staff"
    user_id = f"{prefix}-{uuid4().hex[:10]}"

    with get_db() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE lower(email) = ?",
            (email,),
        ).fetchone()
        if existing is not None:
            raise HTTPException(
                status_code=400,
                detail="An account with this email already exists.",
            )

        dept_key = payload.department_key.strip().lower() if payload.department_key else None
        if target_role == "STAFF" and not dept_key:
            raise HTTPException(
                status_code=400,
                detail="Department is required when registering a staff member.",
            )

        dept_name = "Student Services"
        resolved_dept_key = None
        if dept_key:
            dept_row = conn.execute(
                "SELECT key, name FROM departments WHERE lower(key) = ? AND is_active = true",
                (dept_key,),
            ).fetchone()
            if dept_row is None:
                raise HTTPException(
                    status_code=400,
                    detail="Selected department was not found or is inactive.",
                )
            resolved_dept_key = dept_row["key"]
            dept_name = dept_row["name"]

        conn.execute(
            """
            INSERT INTO users (
                id, name, email, password_hash, role, student_id, programme,
                year, department, department_key, staff_title, phone, is_active, created_at
            ) VALUES (?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, ?, true, ?)
            """,
            (
                user_id,
                name,
                email,
                hash_password(payload.password),
                target_role,
                dept_name,
                resolved_dept_key,
                staff_title,
                phone,
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    created_user = serialize_user(row)
    created_user["open_tickets"] = 0
    return {"user": created_user}


@router.patch("/{user_id}")
def admin_update_user(
    user_id: str,
    payload: UserAdminPatchRequest,
    admin_user: dict = Depends(require_roles("ADMIN")),
):
    updates = payload.model_dump(exclude_unset=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No fields provided to update.")

    with get_db() as conn:
        target = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if target is None:
            raise HTTPException(status_code=404, detail="User not found.")

        clauses = []
        values = []

        if "role" in updates and updates["role"] is not None:
            next_role = updates["role"].strip().upper()
            if next_role not in {"STUDENT", "STAFF", "ADMIN"}:
                raise HTTPException(status_code=400, detail="Role must be STUDENT, STAFF, or ADMIN.")
            clauses.append("role = ?")
            values.append(next_role)

        if "department_key" in updates:
            dept_key = updates["department_key"]
            if dept_key:
                dept = conn.execute(
                    "SELECT key, name FROM departments WHERE lower(key) = ? AND is_active = true",
                    (dept_key.strip().lower(),),
                ).fetchone()
                if dept is None:
                    raise HTTPException(status_code=400, detail="Department not found or inactive.")
                clauses.extend(["department_key = ?", "department = ?"])
                values.extend([dept["key"], dept["name"]])
            else:
                clauses.extend(["department_key = ?", "department = ?"])
                values.extend([None, "Student Services"])

        if "is_active" in updates and updates["is_active"] is not None:
            if user_id == admin_user["id"] and not bool(updates["is_active"]):
                raise HTTPException(status_code=400, detail="You cannot deactivate your own admin account.")
            clauses.append("is_active = ?")
            values.append(bool(updates["is_active"]))

        if "staff_title" in updates:
            clauses.append("staff_title = ?")
            values.append(updates["staff_title"].strip() if updates["staff_title"] else None)

        if clauses:
            values.append(user_id)
            conn.execute(f"UPDATE users SET {', '.join(clauses)} WHERE id = ?", tuple(values))
            conn.commit()

        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
    return {"user": serialize_user(row)}
