from fastapi import APIRouter, Depends

from app.core.dependencies import get_current_user, require_roles, serialize_user
from app.database.connection import get_db
from app.schemas.auth import UserProfileUpdate

router = APIRouter(prefix="/api/users", tags=["Users"])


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
def list_users(_admin: dict = Depends(require_roles("ADMIN"))):
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM users ORDER BY role ASC, created_at DESC"
        ).fetchall()
    return {"users": [serialize_user(r) for r in rows]}
