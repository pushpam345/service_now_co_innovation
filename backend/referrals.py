import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "compass_demo.db"
DEPARTMENTS_PATH = BASE_DIR / "departments.json"

VALID_DEMO_STATUSES = [
    "Submitted",
    "Acknowledged",
    "Appointment pending",
    "Completed",
]


@contextmanager
def _get_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db() -> None:
    with _get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS referrals (
                referral_id TEXT PRIMARY KEY,
                department_id INTEGER NOT NULL,
                department_name TEXT NOT NULL,
                selected_categories TEXT NOT NULL,
                shared_summary TEXT NOT NULL,
                preferred_contact TEXT NOT NULL,
                expected_first_contact TEXT NOT NULL,
                status TEXT NOT NULL,
                consent_granted INTEGER NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def load_services() -> list[dict]:
    with open(DEPARTMENTS_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    departments = data["departments"] if isinstance(data, dict) else data
    services = []
    for dept in departments:
        wait_days = dept["wait_days"]
        wait_label = "Demo: today" if wait_days == 0 else f"Demo: {wait_days} day(s)"
        services.append({
            **dept,
            "availability_label": wait_label,
            "is_demo_data": True,
        })
    return services


def _row_to_dict(row: sqlite3.Row) -> dict:
    return {
        "referral_id": row["referral_id"],
        "department_id": row["department_id"],
        "department_name": row["department_name"],
        "selected_categories": json.loads(row["selected_categories"]),
        "shared_summary": row["shared_summary"],
        "preferred_contact": row["preferred_contact"],
        "expected_first_contact": row["expected_first_contact"],
        "status": row["status"],
        "consent_granted": bool(row["consent_granted"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "is_simulated": True,
        "fallback_guidance": (
            "If nobody contacts you within the expected timeframe, you can return "
            "to Compass to contact Student Affairs Office or use 'Need urgent help?'."
        ),
    }


def create_referral(
    department_id: int,
    selected_categories: list[str],
    shared_summary: str,
    preferred_contact: str,
    consent: bool,
) -> dict:
    if not consent:
        raise ValueError("Explicit student consent is required before creating a referral.")

    services = {s["id"]: s for s in load_services()}
    if department_id not in services:
        raise ValueError(f"Unknown department_id: {department_id}")

    dept = services[department_id]
    clean_summary = shared_summary.strip()
    if not clean_summary:
        raise ValueError("shared_summary cannot be empty.")

    init_db()
    referral_id = f"CMP-{uuid4().hex[:6].upper()}"
    now = datetime.now(timezone.utc).isoformat()
    expected = "Demo: today" if dept["wait_days"] == 0 else f"Demo: ~{dept['wait_days']} day(s)"

    with _get_connection() as conn:
        conn.execute(
            """
            INSERT INTO referrals (
                referral_id, department_id, department_name, selected_categories,
                shared_summary, preferred_contact, expected_first_contact,
                status, consent_granted, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                referral_id,
                dept["id"],
                dept["name"],
                json.dumps(selected_categories),
                clean_summary,
                preferred_contact,
                expected,
                "Submitted",
                1,
                now,
                now,
            ),
        )
        conn.commit()
        row = conn.execute(
            "SELECT * FROM referrals WHERE referral_id = ?", (referral_id,)
        ).fetchone()

    return _row_to_dict(row)


def get_referral(referral_id: str) -> dict | None:
    init_db()
    with _get_connection() as conn:
        row = conn.execute(
            "SELECT * FROM referrals WHERE referral_id = ?", (referral_id,)
        ).fetchone()
    return _row_to_dict(row) if row else None


def list_referrals() -> list[dict]:
    init_db()
    with _get_connection() as conn:
        rows = conn.execute(
            "SELECT * FROM referrals ORDER BY created_at DESC"
        ).fetchall()
    return [_row_to_dict(r) for r in rows]


def update_referral_status(referral_id: str, new_status: str) -> dict | None:
    if new_status not in VALID_DEMO_STATUSES:
        raise ValueError(
            f"Invalid demo status '{new_status}'. Allowed: {VALID_DEMO_STATUSES}"
        )

    init_db()
    now = datetime.now(timezone.utc).isoformat()
    with _get_connection() as conn:
        cur = conn.execute(
            "UPDATE referrals SET status = ?, updated_at = ? WHERE referral_id = ?",
            (new_status, now, referral_id),
        )
        conn.commit()
        if cur.rowcount == 0:
            return None
        row = conn.execute(
            "SELECT * FROM referrals WHERE referral_id = ?", (referral_id,)
        ).fetchone()
    return _row_to_dict(row)
