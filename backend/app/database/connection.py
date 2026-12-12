from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
import json
import sqlite3

from app.core.config import settings
from app.core.security import hash_password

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


@contextmanager
def get_db():
    conn = sqlite3.connect(settings.DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    try:
        yield conn
    finally:
        conn.close()


def _days_ago(days: int, hour: int = 10) -> str:
    dt = datetime.now(timezone.utc) - timedelta(days=days)
    dt = dt.replace(hour=hour, minute=20, second=0, microsecond=0)
    return dt.isoformat()


def init_db() -> None:
    with get_db() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL CHECK(role IN ('STUDENT', 'STAFF', 'ADMIN')),
                student_id TEXT,
                programme TEXT,
                year TEXT,
                department TEXT,
                department_key TEXT,
                staff_title TEXT,
                phone TEXT DEFAULT '',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS departments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                key TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                description TEXT NOT NULL,
                wait_days INTEGER NOT NULL DEFAULT 1,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS sla_policies (
                priority TEXT PRIMARY KEY,
                response_hours INTEGER NOT NULL,
                resolution_hours INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tickets (
                id TEXT PRIMARY KEY,
                ticket_id TEXT UNIQUE NOT NULL,
                submission_group_id TEXT,
                student_user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                summary TEXT NOT NULL,
                description TEXT NOT NULL,
                category TEXT NOT NULL,
                subcategory TEXT,
                priority TEXT NOT NULL,
                status TEXT NOT NULL,
                department TEXT NOT NULL,
                department_key TEXT NOT NULL,
                assigned_staff_id TEXT,
                assigned_staff TEXT,
                resolution TEXT,
                sla_due_at TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (student_user_id) REFERENCES users(id)
            );

            CREATE TABLE IF NOT EXISTS ai_predictions (
                id TEXT PRIMARY KEY,
                ticket_id TEXT NOT NULL,
                category TEXT NOT NULL,
                subcategory TEXT,
                priority_recommendation TEXT NOT NULL,
                confidence REAL,
                recommended_department_key TEXT NOT NULL,
                evidence_json TEXT NOT NULL,
                requires_human_review INTEGER NOT NULL DEFAULT 0,
                analysis_mode TEXT NOT NULL DEFAULT 'llm',
                created_at TEXT NOT NULL,
                FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS ticket_updates (
                id TEXT PRIMARY KEY,
                ticket_id TEXT NOT NULL,
                title TEXT NOT NULL,
                message TEXT NOT NULL,
                actor TEXT NOT NULL,
                old_status TEXT,
                new_status TEXT,
                kind TEXT NOT NULL DEFAULT 'update',
                created_at TEXT NOT NULL,
                FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS notifications (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                title TEXT NOT NULL,
                body TEXT NOT NULL,
                ticket_id TEXT,
                is_read INTEGER NOT NULL DEFAULT 0,
                type TEXT NOT NULL DEFAULT 'update',
                created_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS feedback (
                id TEXT PRIMARY KEY,
                ticket_id TEXT NOT NULL,
                student_user_id TEXT NOT NULL,
                rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
                comment TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                FOREIGN KEY (ticket_id) REFERENCES tickets(id) ON DELETE CASCADE
            );
            """
        )

        now = datetime.now(timezone.utc).isoformat()

        # Seed departments
        for key, name, category, desc, wait_days in SEED_DEPARTMENTS:
            conn.execute(
                """
                INSERT OR IGNORE INTO departments (key, name, category, description, wait_days, is_active, created_at)
                VALUES (?, ?, ?, ?, ?, 1, ?)
                """,
                (key, name, category, desc, wait_days, now),
            )

        # Seed SLA policies
        for priority, resp_h, res_h in SEED_SLAS:
            conn.execute(
                """
                INSERT OR IGNORE INTO sla_policies (priority, response_hours, resolution_hours)
                VALUES (?, ?, ?)
                """,
                (priority, resp_h, res_h),
            )

        # Seed demo users matching frontend/src/utils/constants.js
        demo_users = [
            (
                "student-demo-001",
                "Student User",
                "student@unicare.edu",
                hash_password("Student@123"),
                "STUDENT",
                "STU-2026-001",
                "B.E. Computer Science and Engineering",
                "3rd year",
                "Computer Science",
                None,
                None,
            ),
            (
                "staff-demo-001",
                "Finance Support Desk",
                "staff@unicare.edu",
                hash_password("Staff@123"),
                "STAFF",
                None,
                None,
                None,
                "Finance Office",
                "finance",
                "Student Support Officer",
            ),
            (
                "admin-demo-001",
                "UniCare Administrator",
                "admin@unicare.edu",
                hash_password("Admin@123"),
                "ADMIN",
                None,
                None,
                None,
                "Student Services",
                None,
                "System Administrator",
            ),
        ]
        for user in demo_users:
            conn.execute(
                """
                INSERT OR IGNORE INTO users (
                    id, name, email, password_hash, role, student_id, programme,
                    year, department, department_key, staff_title, phone, is_active, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 1, ?)
                """,
                (*user, now),
            )

        # Seed initial demo tickets only if tickets table is empty
        ticket_count = conn.execute("SELECT COUNT(*) FROM tickets").fetchone()[0]
        if ticket_count == 0:
            demo_tickets = [
                (
                    "ticket-demo-248",
                    "UNI-2026-0248",
                    "seed-group-1",
                    "student-demo-001",
                    "Scholarship credit not reflected",
                    "The semester scholarship amount has not appeared in the student account.",
                    "My scholarship amount for this semester has not been credited yet. I would appreciate an update on the expected process.",
                    "Financial",
                    "scholarship_delay",
                    "HIGH",
                    "IN_PROGRESS",
                    "Finance Office",
                    "finance",
                    "staff-demo-001",
                    "Finance Support Desk",
                    None,
                    _days_ago(4, 11),
                    _days_ago(1, 14),
                ),
                (
                    "ticket-demo-231",
                    "UNI-2026-0231",
                    "seed-group-2",
                    "student-demo-001",
                    "Unable to access exam registration",
                    "The examination registration page is not allowing the student to proceed.",
                    "I am unable to complete my examination registration because the portal keeps showing a blocked status.",
                    "Academic",
                    "exam_registration",
                    "HIGH",
                    "WAITING_FOR_STUDENT",
                    "Academic Affairs",
                    "academic_affairs",
                    None,
                    "Academic Support Desk",
                    None,
                    _days_ago(7, 13),
                    _days_ago(2, 16),
                ),
                (
                    "ticket-demo-198",
                    "UNI-2026-0198",
                    "seed-group-3",
                    "student-demo-001",
                    "Update student profile details",
                    "A correction to the student profile information was requested.",
                    "I noticed an incorrect detail in my student profile and requested a correction.",
                    "General",
                    "profile_correction",
                    "LOW",
                    "RESOLVED",
                    "Student Support",
                    "student_support",
                    None,
                    "Student Services",
                    "The profile detail was corrected. Please check your student profile and contact Student Support if anything still looks incorrect.",
                    _days_ago(16, 10),
                    _days_ago(9, 12),
                ),
            ]
            for t in demo_tickets:
                conn.execute(
                    """
                    INSERT INTO tickets (
                        id, ticket_id, submission_group_id, student_user_id, title,
                        summary, description, category, subcategory, priority, status,
                        department, department_key, assigned_staff_id, assigned_staff,
                        resolution, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    t,
                )

            seed_updates = [
                ("u248-1", "ticket-demo-248", "Concern submitted", "Your concern was received and recorded.", "You", None, "OPEN", "created", _days_ago(4, 11)),
                ("u248-2", "ticket-demo-248", "Assigned to Finance Office", "Your request has been routed to the Finance Office.", "UniCare routing", "OPEN", "ASSIGNED", "assigned", _days_ago(3, 9)),
                ("u248-3", "ticket-demo-248", "Review in progress", "The team is checking the scholarship disbursement record.", "Finance Support Desk", "ASSIGNED", "IN_PROGRESS", "update", _days_ago(1, 14)),
                ("u231-1", "ticket-demo-231", "Concern submitted", "Your concern was received and recorded.", "You", None, "OPEN", "created", _days_ago(7, 13)),
                ("u231-2", "ticket-demo-231", "More information requested", "Please share a screenshot or the exact message shown on the registration page.", "Academic Support Desk", "IN_PROGRESS", "WAITING_FOR_STUDENT", "request", _days_ago(2, 16)),
                ("u198-1", "ticket-demo-198", "Concern submitted", "Your concern was received and recorded.", "You", None, "OPEN", "created", _days_ago(16, 10)),
                ("u198-2", "ticket-demo-198", "Correction completed", "The requested profile correction has been completed. Please review your profile.", "Student Services", "IN_PROGRESS", "RESOLVED", "resolved", _days_ago(9, 12)),
            ]
            for u in seed_updates:
                conn.execute(
                    """
                    INSERT INTO ticket_updates (id, ticket_id, title, message, actor, old_status, new_status, kind, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    u,
                )

            seed_notifs = [
                ("notification-1", "student-demo-001", "A team is reviewing your concern", "Your scholarship request has moved to In progress.", "UNI-2026-0248", 0, "update", _days_ago(1, 14)),
                ("notification-2", "student-demo-001", "A response is needed from you", "Academic Support has requested more information about your exam registration.", "UNI-2026-0231", 0, "request", _days_ago(2, 16)),
                ("notification-3", "student-demo-001", "Your request was resolved", "Your student profile correction has been completed.", "UNI-2026-0198", 1, "resolved", _days_ago(9, 12)),
            ]
            for n in seed_notifs:
                conn.execute(
                    """
                    INSERT INTO notifications (id, user_id, title, body, ticket_id, is_read, type, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    n,
                )

        conn.commit()
