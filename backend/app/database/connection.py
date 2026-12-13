from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import sqlite3

from app.core.config import settings
from app.core.security import hash_password
from app.database.base import Base
from app.database.session import SessionLocal, build_engine
from app.models import (
    Department,
    Notification,
    SLAPolicy,
    Ticket,
    TicketUpdate,
    User,
)

SEED_DEPARTMENTS = [
    ("academic_affairs", "Academic Affairs", "Academic", "Coursework, attendance, exams, and study advising", 2),
    ("finance", "Finance Office", "Financial", "Tuition fees, scholarships, bursaries, and emergency grants", 1),
    ("student_wellbeing", "Student Wellbeing", "Wellbeing", "Non-clinical wellbeing guidance and counselling support", 0),
    ("student_welfare", "Student Welfare", "Housing and peer support", "Accommodation, hostel issues, and peer mentorship", 2),
    ("health_services", "Health Services", "Physical health", "Medical consultations and physical health support", 1),
    ("accessibility_services", "Accessibility Services", "Accessibility", "Disability accommodations and assistive learning support", 3),
    ("student_grievance_cell", "Student Grievance Cell", "Grievance", "Harassment, bullying, discrimination, and formal complaints", 1),
    ("career_services", "Career Services", "Career", "Internships, placements, resume review, and career guidance", 2),
    ("international_relations", "International Relations", "International student support", "Visas, documentation, and cultural adjustment", 2),
    ("student_support", "Student Support", "General", "General student enquiries and multi-department navigation", 1),
]

SEED_SLAS = [
    ("URGENT", 1, 4),
    ("HIGH", 4, 24),
    ("MEDIUM", 24, 72),
    ("LOW", 48, 120),
]


def _days_ago(days: int, hour: int = 10) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=days)
    dt = dt.replace(hour=hour, minute=20, second=0, microsecond=0)
    return dt.isoformat()


class _QueryAdapter:
    """
    Lightweight database connection helper wrapping SQLAlchemy Engine so existing
    SQL-based route handlers work transparently on both PostgreSQL (Supabase/Neon)
    and SQLite without raw sqlite3 lock-in.
    """

    def __init__(self, db_session):
        self._session = db_session
        self._dialect = db_session.bind.dialect.name

    def _adapt_sql(self, sql: str) -> tuple[str, dict | None]:
        return sql, None

    def execute(self, sql: str, params=()):
        # Convert qmark (?) placeholders to SQLAlchemy bind params (:p0, :p1, ...)
        from sqlalchemy import text

        if params:
            parts = sql.split("?")
            rebuilt = []
            bind_dict = {}
            for idx, part in enumerate(parts[:-1]):
                rebuilt.append(part)
                key = f"p{idx}"
                rebuilt.append(f":{key}")
                bind_dict[key] = params[idx]
            rebuilt.append(parts[-1])
            final_sql = "".join(rebuilt)
            res = self._session.execute(text(final_sql), bind_dict)
        else:
            res = self._session.execute(text(sql))
        return _ResultWrapper(res)

    def commit(self):
        self._session.commit()

    def rollback(self):
        self._session.rollback()


class _ResultWrapper:
    def __init__(self, sa_result):
        self._res = sa_result
        self.rowcount = sa_result.rowcount
        self.lastrowid = getattr(sa_result, "lastrowid", None)

    def fetchone(self):
        row = self._res.mappings().first()
        return _RowProxy(dict(row)) if row is not None else None

    def fetchall(self):
        return [_RowProxy(dict(r)) for r in self._res.mappings().all()]


class _RowProxy(dict):
    """Supports both dict['col'] and tuple-index row[0] access."""

    def __getitem__(self, key):
        if isinstance(key, int):
            return list(self.values())[key]
        return super().__getitem__(key)


_ENGINE_CACHE: dict[str, object] = {}


def _active_engine():
    # Always honor dynamic settings.DATABASE_URL or settings.DB_PATH updates in tests
    url = settings.DATABASE_URL
    if str(settings.DB_PATH) != str(getattr(settings, "_DEFAULT_DB_PATH", settings.DB_PATH)) and url.startswith("sqlite"):
        url = f"sqlite:///{settings.DB_PATH.as_posix()}"
    if url not in _ENGINE_CACHE:
        _ENGINE_CACHE[url] = build_engine(url)
    return _ENGINE_CACHE[url]


@contextmanager
def get_db():
    eng = _active_engine()
    session = SessionLocal(bind=eng)
    adapter = _QueryAdapter(session)
    try:
        yield adapter
    except Exception:
        session.rollback()
        raise
    finally:
        session.close()


def _ensure_schema_columns(eng) -> None:
    """Safely add new columns to pre-existing tables without dropping data."""
    from sqlalchemy import inspect, text

    inspector = inspect(eng)
    required = {
        "sla_policies": {
            "policy_source": "VARCHAR(32) NOT NULL DEFAULT 'demonstration_default'",
        },
        "tickets": {
            "idempotency_key": "VARCHAR(128)",
            "department_id": "INTEGER",
            "requires_human_review": "BOOLEAN NOT NULL DEFAULT FALSE",
            "response_due_at": "VARCHAR(64)",
            "resolved_at": "VARCHAR(64)",
        },
        "ticket_updates": {
            "actor_id": "VARCHAR(64)",
            "actor_role": "VARCHAR(20)",
            "is_internal": "BOOLEAN NOT NULL DEFAULT FALSE",
        },
        "notifications": {
            "event_key": "VARCHAR(160)",
        },
    }

    with eng.begin() as conn:
        for table_name, columns in required.items():
            if not inspector.has_table(table_name):
                continue
            existing = {col["name"] for col in inspector.get_columns(table_name)}
            for col_name, col_def in columns.items():
                if col_name not in existing:
                    conn.execute(
                        text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def}")
                    )


def init_db() -> None:
    eng = _active_engine()
    Base.metadata.create_all(bind=eng)
    _ensure_schema_columns(eng)
    now = datetime.now(timezone.utc).isoformat()

    with SessionLocal(bind=eng) as db:
        for key, name, category, desc, wait_days in SEED_DEPARTMENTS:
            if not db.query(Department).filter_by(key=key).first():
                db.add(
                    Department(
                        key=key,
                        name=name,
                        category=category,
                        description=desc,
                        wait_days=wait_days,
                        is_active=True,
                        created_at=now,
                    )
                )

        for priority, resp_h, res_h in SEED_SLAS:
            if not db.query(SLAPolicy).filter_by(priority=priority).first():
                db.add(
                    SLAPolicy(
                        priority=priority,
                        response_hours=resp_h,
                        resolution_hours=res_h,
                    )
                )

        demo_users = [
            User(
                id="student-demo-001",
                name="Student User",
                email="student@unicare.edu",
                password_hash=hash_password("Student@123"),
                role="STUDENT",
                student_id="STU-2026-001",
                programme="B.E. Computer Science and Engineering",
                year="3rd year",
                department="Computer Science",
                department_key=None,
                staff_title=None,
                phone="",
                is_active=True,
                created_at=now,
            ),
            User(
                id="staff-demo-001",
                name="Finance Support Desk",
                email="staff@unicare.edu",
                password_hash=hash_password("Staff@123"),
                role="STAFF",
                department="Finance Office",
                department_key="finance",
                staff_title="Student Support Officer",
                phone="",
                is_active=True,
                created_at=now,
            ),
            User(
                id="admin-demo-001",
                name="CampusFlow Administrator",
                email="admin@unicare.edu",
                password_hash=hash_password("Admin@123"),
                role="ADMIN",
                department="Student Services",
                department_key=None,
                staff_title="System Administrator",
                phone="",
                is_active=True,
                created_at=now,
            ),
        ]
        for u in demo_users:
            if not db.query(User).filter_by(id=u.id).first():
                db.add(u)

        db.flush()

        if db.query(Ticket).count() == 0:
            db.add_all([
                Ticket(
                    id="ticket-demo-248",
                    ticket_id="UNI-2026-0248",
                    submission_group_id="seed-group-1",
                    student_user_id="student-demo-001",
                    title="Scholarship credit not reflected",
                    summary="The semester scholarship amount has not appeared in the student account.",
                    description="My scholarship amount for this semester has not been credited yet. I would appreciate an update on the expected process.",
                    category="Financial",
                    subcategory="scholarship_delay",
                    priority="HIGH",
                    status="IN_PROGRESS",
                    department="Finance Office",
                    department_key="finance",
                    assigned_staff_id="staff-demo-001",
                    assigned_staff="Finance Support Desk",
                    resolution=None,
                    created_at=_days_ago(4, 11),
                    updated_at=_days_ago(1, 14),
                ),
                Ticket(
                    id="ticket-demo-231",
                    ticket_id="UNI-2026-0231",
                    submission_group_id="seed-group-2",
                    student_user_id="student-demo-001",
                    title="Unable to access exam registration",
                    summary="The examination registration page is not allowing the student to proceed.",
                    description="I am unable to complete my examination registration because the portal keeps showing a blocked status.",
                    category="Academic",
                    subcategory="exam_registration",
                    priority="HIGH",
                    status="WAITING_FOR_STUDENT",
                    department="Academic Affairs",
                    department_key="academic_affairs",
                    assigned_staff_id=None,
                    assigned_staff="Academic Support Desk",
                    resolution=None,
                    created_at=_days_ago(7, 13),
                    updated_at=_days_ago(2, 16),
                ),
                Ticket(
                    id="ticket-demo-198",
                    ticket_id="UNI-2026-0198",
                    submission_group_id="seed-group-3",
                    student_user_id="student-demo-001",
                    title="Update student profile details",
                    summary="A correction to the student profile information was requested.",
                    description="I noticed an incorrect detail in my student profile and requested a correction.",
                    category="General",
                    subcategory="profile_correction",
                    priority="LOW",
                    status="RESOLVED",
                    department="Student Support",
                    department_key="student_support",
                    assigned_staff_id=None,
                    assigned_staff="Student Services",
                    resolution="The profile detail was corrected. Please check your student profile and contact Student Support if anything still looks incorrect.",
                    created_at=_days_ago(16, 10),
                    updated_at=_days_ago(9, 12),
                ),
            ])
            db.flush()

            db.add_all([
                TicketUpdate(id="u248-1", ticket_id="ticket-demo-248", title="Concern submitted", message="Your concern was received and recorded.", actor="You", old_status=None, new_status="OPEN", kind="created", created_at=_days_ago(4, 11)),
                TicketUpdate(id="u248-2", ticket_id="ticket-demo-248", title="Assigned to Finance Office", message="Your request has been routed to the Finance Office.", actor="CampusFlow routing", old_status="OPEN", new_status="ASSIGNED", kind="assigned", created_at=_days_ago(3, 9)),
                TicketUpdate(id="u248-3", ticket_id="ticket-demo-248", title="Review in progress", message="The team is checking the scholarship disbursement record.", actor="Finance Support Desk", old_status="ASSIGNED", new_status="IN_PROGRESS", kind="update", created_at=_days_ago(1, 14)),
                TicketUpdate(id="u231-1", ticket_id="ticket-demo-231", title="Concern submitted", message="Your concern was received and recorded.", actor="You", old_status=None, new_status="OPEN", kind="created", created_at=_days_ago(7, 13)),
                TicketUpdate(id="u231-2", ticket_id="ticket-demo-231", title="More information requested", message="Please share a screenshot or the exact message shown on the registration page.", actor="Academic Support Desk", old_status="IN_PROGRESS", new_status="WAITING_FOR_STUDENT", kind="request", created_at=_days_ago(2, 16)),
                TicketUpdate(id="u198-1", ticket_id="ticket-demo-198", title="Concern submitted", message="Your concern was received and recorded.", actor="You", old_status=None, new_status="OPEN", kind="created", created_at=_days_ago(16, 10)),
                TicketUpdate(id="u198-2", ticket_id="ticket-demo-198", title="Correction completed", message="The requested profile correction has been completed. Please review your profile.", actor="Student Services", old_status="IN_PROGRESS", new_status="RESOLVED", kind="resolved", created_at=_days_ago(9, 12)),
            ])

            db.add_all([
                Notification(id="notification-1", user_id="student-demo-001", title="A team is reviewing your concern", body="Your scholarship request has moved to In progress.", ticket_id="UNI-2026-0248", is_read=False, type="update", created_at=_days_ago(1, 14)),
                Notification(id="notification-2", user_id="student-demo-001", title="A response is needed from you", body="Academic Support has requested more information about your exam registration.", ticket_id="UNI-2026-0231", is_read=False, type="request", created_at=_days_ago(2, 16)),
                Notification(id="notification-3", user_id="student-demo-001", title="Your request was resolved", body="Your student profile correction has been completed.", ticket_id="UNI-2026-0198", is_read=True, type="resolved", created_at=_days_ago(9, 12)),
            ])

        db.commit()
