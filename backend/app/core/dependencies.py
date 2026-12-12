from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.security import decode_access_token
from app.database.connection import get_db

bearer_scheme = HTTPBearer(auto_error=False)


def serialize_user(row) -> dict:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "studentId": row["student_id"],
        "student_id": row["student_id"],
        "programme": row["programme"],
        "year": row["year"],
        "department": row["department"],
        "department_key": row["department_key"],
        "staffTitle": row["staff_title"],
        "phone": row["phone"] or "",
        "is_active": bool(row["is_active"]),
    }


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
        )

    payload = decode_access_token(credentials.credentials)
    if not payload or not payload.get("sub"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired authentication token.",
        )

    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE id = ? AND is_active = true",
            (payload["sub"],),
        ).fetchone()

    if row is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found or inactive.",
        )

    return serialize_user(row)


def require_roles(*allowed_roles: str):
    normalized = {role.upper() for role in allowed_roles}

    def dependency(current_user: dict = Depends(get_current_user)) -> dict:
        if current_user["role"].upper() not in normalized:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to perform this action.",
            )
        return current_user

    return dependency
