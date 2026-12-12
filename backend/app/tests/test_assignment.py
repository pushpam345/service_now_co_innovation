"""Tests for staff workload calculation, auto-assignment, manual reassignment, and queues (Student 5)."""

from datetime import datetime, timezone
import sys
import tempfile
from pathlib import Path
from uuid import uuid4

BACKEND_DIR = Path(__file__).resolve().parents[2]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import pytest
from app.core.config import settings
from app.core.security import hash_password
from app.database.connection import get_db, init_db
from app.schemas.tickets import TicketAssignRequest, TicketCreateRequest, TicketUpdateActionRequest
from app.services.assignment_service import calculate_department_staff_workloads
from app.services.ticket_service import (
    add_ticket_update,
    assign_ticket_to_staff,
    create_ticket,
    get_ticket_with_access,
)


def _setup(tmp_path: Path):
    settings.DB_PATH = tmp_path / "assignment_test.db"
    init_db()
    with get_db() as conn:
        student = dict(conn.execute("SELECT * FROM users WHERE id = 'student-demo-001'").fetchone())
        staff1 = dict(conn.execute("SELECT * FROM users WHERE id = 'staff-demo-001'").fetchone())
        admin = dict(conn.execute("SELECT * FROM users WHERE id = 'admin-demo-001'").fetchone())
        return student, staff1, admin


def _create_staff_user(name: str, email: str, dept_key: str, dept_name: str, *, active: bool = True) -> dict:
    uid = f"staff-{uuid4().hex[:8]}"
    now = datetime.now(timezone.utc).isoformat()
    with get_db() as conn:
        conn.execute(
            """
            INSERT INTO users (
                id, name, email, password_hash, role, department, department_key,
                staff_title, phone, is_active, created_at
            ) VALUES (?, ?, ?, ?, 'STAFF', ?, ?, 'Support Officer', '', ?, ?)
            """,
            (uid, name, email, hash_password("Staff@123"), dept_name, dept_key, active, now),
        )
        conn.commit()
        return dict(conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone())


def test_auto_assignment_uses_lowest_real_workload_and_skips_inactive(tmp_path: Path):
    student, staff1, _admin = _setup(tmp_path)
    staff2 = _create_staff_user("Finance Staff Two", "staff2@unicare.edu", "finance", "Finance Office", active=True)
    inactive_staff = _create_staff_user("Inactive Finance", "inactive@unicare.edu", "finance", "Finance Office", active=False)

    with get_db() as conn:
        workloads = calculate_department_staff_workloads(conn, "finance")
        ids = {w["id"] for w in workloads}
        assert staff1["id"] in ids
        assert staff2["id"] in ids
        assert inactive_staff["id"] not in ids
        # staff-demo-001 has 1 seeded open ticket in finance; staff2 has 0
        assert workloads[0]["id"] == staff2["id"]
        assert workloads[0]["open_tickets"] == 0

    created1 = create_ticket(
        TicketCreateRequest(
            title="Scholarship bank update",
            description="Need scholarship bank details updated.",
            category="financial",
            priority="HIGH",
            department_key="finance",
        ),
        student,
    )
    assert created1["status"] == "ASSIGNED"
    assert created1["assigned_staff_id"] == staff2["id"]
    assert created1["assigned_staff"] == staff2["name"]

    # Now both staff1 and staff2 have 1 open ticket; create a second ticket for staff2 then verify next goes to lowest
    with get_db() as conn:
        w_after = calculate_department_staff_workloads(conn, "finance")
        counts = {w["id"]: w["open_tickets"] for w in w_after}
        assert counts[staff2["id"]] == 1


def test_unassigned_queue_when_no_eligible_staff_exist(tmp_path: Path):
    student, _staff1, _admin = _setup(tmp_path)
    # No active staff exist in career_services in seeded DB
    created = create_ticket(
        TicketCreateRequest(
            title="Internship letter request",
            description="Need an internship verification letter.",
            category="career",
            priority="MEDIUM",
            department_key="career_services",
        ),
        student,
    )
    assert created["status"] == "OPEN"
    assert created["assigned_staff_id"] is None
    assert created["assigned_staff"] is None

    with get_db() as conn:
        hist = conn.execute(
            "SELECT * FROM ticket_assignments WHERE ticket_id = ?",
            (created["id"],),
        ).fetchall()
        assert len(hist) == 1
        assert hist[0]["assignment_mode"] == "unassigned_queue"


def test_manual_reassignment_unassign_and_department_permissions(tmp_path: Path):
    student, staff1, admin = _setup(tmp_path)
    staff2 = _create_staff_user("Finance Staff B", "staffb@unicare.edu", "finance", "Finance Office")
    acad_staff = _create_staff_user("Academic Staff", "acad@unicare.edu", "academic_affairs", "Academic Affairs")

    created = create_ticket(
        TicketCreateRequest(
            title="Tuition receipt needed",
            description="Need official tuition fee receipt.",
            category="financial",
            priority="MEDIUM",
            department_key="finance",
            auto_assign=False,
        ),
        student,
    )
    assert created["status"] == "OPEN"

    # Cross-department staff cannot assign finance ticket
    with pytest.raises(PermissionError):
        assign_ticket_to_staff(created["ticket_id"], acad_staff, TicketAssignRequest(staff_id=acad_staff["id"]))

    # Staff cannot assign finance ticket to academic staff
    with pytest.raises(PermissionError):
        assign_ticket_to_staff(created["ticket_id"], staff1, TicketAssignRequest(staff_id=acad_staff["id"]))

    # Admin cannot assign finance ticket to academic staff without allow_cross_department
    with pytest.raises(ValueError):
        assign_ticket_to_staff(created["ticket_id"], admin, TicketAssignRequest(staff_id=acad_staff["id"]))

    # Admin assigns to staff1, then reassigns to staff2
    assigned1 = assign_ticket_to_staff(created["ticket_id"], admin, TicketAssignRequest(staff_id=staff1["id"]))
    assert assigned1["assigned_staff_id"] == staff1["id"]
    assert assigned1["status"] == "ASSIGNED"

    reassigned = assign_ticket_to_staff(
        created["ticket_id"],
        admin,
        TicketAssignRequest(staff_id=staff2["id"], reason="Balancing finance queue"),
    )
    assert reassigned["assigned_staff_id"] == staff2["id"]
    assert len(reassigned["assignment_history"]) == 2

    # Return to unassigned queue
    queued = assign_ticket_to_staff(
        created["ticket_id"],
        admin,
        TicketAssignRequest(unassign=True, reason="Needs re-triage"),
    )
    assert queued["assigned_staff_id"] is None
    assert queued["status"] == "OPEN"
    assert len(queued["assignment_history"]) == 3

    # Verify student still cannot see internal assignment_history metadata
    student_view = get_ticket_with_access(created["ticket_id"], student)
    assert student_view["assignment_history"] == []

    # Resolved tickets must not count toward open workload
    assign_ticket_to_staff(created["ticket_id"], admin, TicketAssignRequest(staff_id=staff2["id"]))
    add_ticket_update(
        created["ticket_id"],
        TicketUpdateActionRequest(message="Receipt issued.", kind="resolved", status="RESOLVED"),
        staff2,
    )
    with get_db() as conn:
        w = calculate_department_staff_workloads(conn, "finance")
        staff2_load = next(item for item in w if item["id"] == staff2["id"])
        assert staff2_load["open_tickets"] == 0
        assert staff2_load["total_tickets"] >= 1


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp)
        (p / "1").mkdir()
        test_auto_assignment_uses_lowest_real_workload_and_skips_inactive(p / "1")
        (p / "2").mkdir()
        test_unassigned_queue_when_no_eligible_staff_exist(p / "2")
        (p / "3").mkdir()
        test_manual_reassignment_unassign_and_department_permissions(p / "3")
    print("test_assignment.py PASSED!")
