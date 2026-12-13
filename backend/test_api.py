import json
import socket
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

from fastapi import HTTPException

from app.core.config import settings
from app.database.connection import init_db
import main
import referrals


def _setup_temp_dbs(tmp_path: Path):
    referrals.DB_PATH = tmp_path / "test_compass.db"
    settings.DB_PATH = tmp_path / "test_unicare.db"
    init_db()


def test_compass_and_unicare_direct_handlers(tmp_path: Path):
    _setup_temp_dbs(tmp_path)

    assert main.health() == {"status": "ok"}

    # --- Legacy / Compass routes still work ---
    svc = main.get_services()
    assert svc["is_demo_data"] is True
    assert len(svc["services"]) == 12

    urgent = main.triage(
        main.TriageRequest(message="I feel hopeless and I want to hurt myself tonight.")
    )
    assert urgent["urgent_help_required"] is True
    assert urgent["analysis_mode"] == "safety_gateway"

    # --- UniCare Auth: demo accounts & registration ---
    from app.api.v1 import ai as ai_router
    from app.api.v1 import analytics as analytics_router
    from app.api.v1 import auth as auth_router
    from app.api.v1 import departments as dept_router
    from app.api.v1 import notifications as notif_router
    from app.api.v1 import tickets as tickets_router
    from app.api.v1 import users as users_router
    from app.core.dependencies import get_current_user, require_roles
    from app.schemas.ai import AIAnalyzeRequest
    from app.schemas.auth import LoginRequest, RegisterRequest, UserProfileUpdate
    from app.schemas.tickets import TicketCreateRequest, TicketUpdateActionRequest

    student_login = auth_router.login(
        LoginRequest(email="student@unicare.edu", password="Student@123")
    )
    assert student_login["user"]["role"] == "STUDENT"
    assert student_login["access_token"]
    student_user = student_login["user"]

    staff_login = auth_router.login(
        LoginRequest(email="staff@unicare.edu", password="Staff@123")
    )
    staff_user = staff_login["user"]
    assert staff_user["role"] == "STAFF"
    assert staff_user["department_key"] == "finance"

    admin_login = auth_router.login(
        LoginRequest(email="admin@unicare.edu", password="Admin@123")
    )
    admin_user = admin_login["user"]
    assert admin_user["role"] == "ADMIN"

    # Register a second student to test ownership isolation
    other_reg = auth_router.register(
        RegisterRequest(
            name="Other Student",
            email="other@unicare.edu",
            password="Password123!",
            studentId="STU-2026-999",
            programme="B.Sc Physics",
            year="2nd year",
        )
    )
    other_student = other_reg["user"]
    assert other_student["role"] == "STUDENT"

    # Profile update
    updated_me = users_router.update_me(
        UserProfileUpdate(phone="9876543210"),
        current_user=student_user,
    )
    assert updated_me["user"]["phone"] == "9876543210"

    # --- AI analyze contract ---
    ai_res = ai_router.analyze_endpoint(
        AIAnalyzeRequest(
            message="I have not received my scholarship and my exam registration is blocked."
        ),
        _current_user=student_user,
    )
    assert ai_res["requires_clarification"] is False
    assert ai_res["summary"]
    depts = {c["recommended_department_key"] for c in ai_res["concerns"]}
    assert {"finance", "academic_affairs"}.issubset(depts)

    # --- Ticket creation & RBAC ---
    created = tickets_router.create_ticket_endpoint(
        TicketCreateRequest(
            title="Financial support request",
            description="I have not received my scholarship.",
            category="financial",
            priority="HIGH",
            department_key="finance",
            ai_summary=ai_res["summary"],
            ai_prediction=ai_res["concerns"][0],
            auto_assign=False,  # Preserve OPEN -> manual assign test; auto_assign=True covered in test_assignment.py
        ),
        student_user=student_user,
    )
    tid = created["ticket_id"]
    assert created["status"] == "OPEN"
    assert created["department_key"] == "finance"

    # Student can see own tickets; other student gets 403
    my_list = tickets_router.my_tickets_endpoint(student_user=student_user)
    assert any(t["ticket_id"] == tid for t in my_list["tickets"])

    try:
        tickets_router.get_ticket_endpoint(tid, current_user=other_student)
        raise AssertionError("Expected 403 when another student accesses ticket")
    except HTTPException as exc:
        assert exc.status_code == 403

    # Staff in finance can view, assign, and update ticket
    staff_tickets = tickets_router.all_tickets_endpoint(current_user=staff_user)
    assert any(t["ticket_id"] == tid for t in staff_tickets["tickets"])

    assigned = tickets_router.assign_ticket_endpoint(tid, staff_user=staff_user)
    assert assigned["status"] == "ASSIGNED"
    assert assigned["assigned_staff"] == staff_user["name"]

    progressed = tickets_router.update_ticket_endpoint(
        tid,
        TicketUpdateActionRequest(
            message="Checking disbursement batch now.",
            kind="update",
            status="IN_PROGRESS",
        ),
        current_user=staff_user,
    )
    assert progressed["status"] == "IN_PROGRESS"

    # Student receives notification & admin analytics reflects counts
    notifs = notif_router.my_notifications(current_user=student_user)
    assert len(notifs["notifications"]) >= 1
    summary = analytics_router.analytics_summary(_user=admin_user)
    assert summary["total_tickets"] >= 4
    depts_resp = dept_router.list_departments()
    assert len(depts_resp["departments"]) == 10


def test_live_http_auth_ai_and_ticket_flow():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]

    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", str(port)],
        cwd=str(Path(__file__).resolve().parent),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    try:
        base = f"http://127.0.0.1:{port}"
        for _ in range(30):
            try:
                with urllib.request.urlopen(f"{base}/api/health", timeout=1) as resp:
                    if resp.status == 200:
                        break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Uvicorn server failed to start")

        # 1. Login via HTTP
        login_req = urllib.request.Request(
            f"{base}/api/auth/login",
            data=json.dumps({
                "email": "student@unicare.edu",
                "password": "Student@123",
            }).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(login_req, timeout=2) as resp:
            login_data = json.loads(resp.read().decode("utf-8"))
            token = login_data["access_token"]
            assert login_data["user"]["email"] == "student@unicare.edu"

        # 2. Analyze concern via HTTP with Bearer token
        ai_req = urllib.request.Request(
            f"{base}/api/ai/analyze",
            data=json.dumps({
                "message": "My scholarship is delayed and I am worried about fees."
            }).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {token}",
            },
            method="POST",
        )
        with urllib.request.urlopen(ai_req, timeout=2) as resp:
            ai_data = json.loads(resp.read().decode("utf-8"))
            assert len(ai_data["concerns"]) >= 1

        # 3. Unauthorized access to /api/tickets as STUDENT -> 403
        unauth_req = urllib.request.Request(
            f"{base}/api/tickets",
            headers={"Authorization": f"Bearer {token}"},
            method="GET",
        )
        try:
            urllib.request.urlopen(unauth_req, timeout=2)
            raise AssertionError("Expected 403 for student calling GET /api/tickets")
        except urllib.error.HTTPError as err:
            assert err.code == 403
    finally:
        proc.terminate()
        proc.wait(timeout=5)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        test_compass_and_unicare_direct_handlers(Path(d))
    test_live_http_auth_ai_and_ticket_flow()
    print("ALL UNICARE + COMPASS BACKEND TESTS PASSED!")
