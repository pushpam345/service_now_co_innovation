from datetime import datetime, timezone
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, status

from app.core.dependencies import get_current_user, serialize_user
from app.core.security import create_access_token, hash_password, verify_password
from app.database.connection import get_db
from app.schemas.auth import LoginRequest, RegisterRequest

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.get("/me")
def auth_me(current_user: dict = Depends(get_current_user)):
    return {"user": current_user}


@router.post("/login")
def login(payload: LoginRequest):
    email = payload.email.strip().lower()
    with get_db() as conn:
        row = conn.execute(
            "SELECT * FROM users WHERE lower(email) = ? AND is_active = true",
            (email,),
        ).fetchone()

    if row is None or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    user = serialize_user(row)
    token = create_access_token(
        subject=user["id"],
        role=user["role"],
        extra={"department_key": user["department_key"]},
    )
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest):
    email = payload.email.strip().lower()
    now = datetime.now(timezone.utc).isoformat()
    user_id = f"student-{uuid4().hex[:10]}"
    student_id = (payload.studentId or payload.student_id or "").strip() or f"STU-{uuid4().hex[:6].upper()}"

    with get_db() as conn:
        existing = conn.execute(
            "SELECT id FROM users WHERE lower(email) = ?",
            (email,),
        ).fetchone()
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="An account with this email already exists.",
            )

        conn.execute(
            """
            INSERT INTO users (
                id, name, email, password_hash, role, student_id, programme,
                year, department, department_key, staff_title, phone, is_active, created_at
            ) VALUES (?, ?, ?, ?, 'STUDENT', ?, ?, ?, 'Student', NULL, NULL, '', true, ?)
            """,
            (
                user_id,
                payload.name.strip(),
                email,
                hash_password(payload.password),
                student_id,
                (payload.programme or "Programme not provided").strip(),
                payload.year or "Year not provided",
                now,
            ),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    user = serialize_user(row)
    token = create_access_token(subject=user["id"], role=user["role"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user,
    }
