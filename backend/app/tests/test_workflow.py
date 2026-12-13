"""End-to-end integration tests for the complete UniCare AI workflow (Student 5)."""

from datetime import datetime, timedelta, timezone
import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from fastapi.testclient import TestClient
from app.core.config import settings
from app.core.security import create_access_token
from app.database.connection import get_db, init_db
from main import app


def _make_client(tmp_path: Path) -> TestClient:
    settings.DB_PATH = tmp_path / "workflow_test.db"
    init_db()
    return TestClient(app)


def _login(client: TestClient, email: str, password: str) -> tuple[str, dict]:
    res = client.post("/api/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    data = res.json()
    return data["access_token"], data["user"]


def test_full_student_to_staff_multi_concern_lifecycle_and_analytics(tmp_path: Path):
    client = _make_client(tmp_path)

    # 1. Register a fresh student (empty initial ticket list)
    reg = client.post(
        "/api/auth/register",
        json={
            "name": "Asha Nair",
            "email": "asha@unicare.edu",
            "password": "StrongPassword123",
            "studentId": "STU-2026-444",
            "programme": "B.Tech CS",
            "year": "2nd year",
        },
    )
    assert reg.status_code == 201, reg.text
    student_token = reg.json()["access_token"]
    student_headers = {"Authorization": f"Bearer {student_token}"}

    # Empty state check
    empty_res = client.get("/api/tickets/my", headers=student_headers)
    assert empty_res.status_code == 200
    assert empty_res.json()["tickets"] == []

    # 2. AI analysis MUST NOT create tickets before confirmation
    ai_res = client.post(
        "/api/ai/analyze",
        headers=student_headers,
        json={"message": "I have not received my scholarship and my exam registration is blocked."},
    )
    assert ai_res.status_code == 200, ai_res.text
    ai_data = ai_res.json()
    assert len(ai_data["concerns"]) >= 2

    still_empty = client.get("/api/tickets/my", headers=student_headers)
    assert still_empty.json()["tickets"] == []

    # 3. Student confirms multiple concerns -> atomic grouped creation + idempotency
    batch_payload = {
        "submission_group_id": "grp-asha-001",
        "idempotency_key": "idem-asha-001",
        "concerns": [
            {
                "title": "Financial support request",
                "description": "I have not received my scholarship and my exam registration is blocked.",
                "category": c["category"],
                "subcategory": c["subcategory"],
                "priority": c["priority_recommendation"],
                "department_key": c["recommended_department_key"],
                "ai_summary": ai_data["summary"],
                "ai_prediction": c,
            }
            for c in ai_data["concerns"][:2]
        ],
    }
    created_batch = client.post("/api/tickets/batch", headers=student_headers, json=batch_payload)
    assert created_batch.status_code == 201, created_batch.text
    batch_json = created_batch.json()
    assert batch_json["deduplicated"] is False
    assert len(batch_json["tickets"]) == 2
    assert all(t["submission_group_id"] == "grp-asha-001" for t in batch_json["tickets"])
    assert len({t["ticket_id"] for t in batch_json["tickets"]}) == 2

    # Repeat same idempotency_key -> no duplicate tickets
    dup_batch = client.post("/api/tickets/batch", headers=student_headers, json=batch_payload)
    assert dup_batch.status_code == 201
    assert dup_batch.json()["deduplicated"] is True
    assert [t["ticket_id"] for t in dup_batch.json()["tickets"]] == [
        t["ticket_id"] for t in batch_json["tickets"]
    ]

    finance_ticket = next(t for t in batch_json["tickets"] if t["department_key"] == "finance")
    acad_ticket = next(t for t in batch_json["tickets"] if t["department_key"] == "academic_affairs")
    assert finance_ticket["status"] == "ASSIGNED"  # auto-assigned to staff-demo-001
    assert acad_ticket["status"] == "OPEN"         # unassigned queue (no academic staff seeded)

    # 4. Staff workflow: view, internal note (hidden from student), request info, student reply, resolve, feedback
    staff_token, _staff_user = _login(client, "staff@unicare.edu", "Staff@123")
    staff_headers = {"Authorization": f"Bearer {staff_token}"}

    # Staff cannot view academic_affairs ticket
    cross_dept = client.get(f"/api/tickets/{acad_ticket['ticket_id']}", headers=staff_headers)
    assert cross_dept.status_code == 403

    # Invalid status transition (ASSIGNED -> REOPENED not allowed)
    bad_transition = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=staff_headers,
        json={"message": "Invalid jump", "kind": "update", "status": "REOPENED"},
    )
    assert bad_transition.status_code == 400

    # Staff adds internal note -> visible to staff, hidden from student!
    internal_res = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=staff_headers,
        json={"message": "Internal payroll check #42", "kind": "update", "is_internal": True},
    )
    assert internal_res.status_code == 200
    assert any(u["is_internal"] for u in internal_res.json()["updates"])

    student_ticket_view = client.get(f"/api/tickets/{finance_ticket['ticket_id']}", headers=student_headers)
    assert student_ticket_view.status_code == 200
    assert all(not u["is_internal"] for u in student_ticket_view.json()["updates"])
    assert all("Internal payroll check" not in u["message"] for u in student_ticket_view.json()["updates"])

    # Student cannot mark ticket resolved or post internal notes
    student_resolve_attempt = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=student_headers,
        json={"message": "Self resolving", "kind": "resolved", "status": "RESOLVED"},
    )
    assert student_resolve_attempt.status_code == 403

    # Staff requests info -> WAITING_FOR_STUDENT
    req_info = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=staff_headers,
        json={"message": "Please share your bank passbook reference.", "kind": "request"},
    )
    assert req_info.status_code == 200
    assert req_info.json()["status"] == "WAITING_FOR_STUDENT"

    # Student replies -> moves back to IN_PROGRESS & notifies assigned staff
    reply = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=student_headers,
        json={"message": "Reference number is BANK-9988.", "kind": "response"},
    )
    assert reply.status_code == 200
    assert reply.json()["status"] == "IN_PROGRESS"

    staff_notifs = client.get("/api/notifications/my", headers=staff_headers).json()
    assert staff_notifs["unread_count"] >= 1

    # Staff resolves -> RESOLVED, student reopens -> REOPENED, staff resolves again -> RESOLVED, student submits feedback
    resolved1 = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=staff_headers,
        json={"message": "Scholarship batch released.", "kind": "resolved"},
    )
    assert resolved1.status_code == 200
    assert resolved1.json()["status"] == "RESOLVED"
    assert resolved1.json()["resolved_at"] is not None

    reopened = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=student_headers,
        json={"message": "Amount is partial, please verify.", "kind": "reopen"},
    )
    assert reopened.status_code == 200
    assert reopened.json()["status"] == "REOPENED"

    resolved2 = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/updates",
        headers=staff_headers,
        json={"message": "Remaining balance released.", "kind": "resolved"},
    )
    assert resolved2.status_code == 200
    assert resolved2.json()["status"] == "RESOLVED"

    fb = client.post(
        f"/api/tickets/{finance_ticket['ticket_id']}/feedback",
        headers=student_headers,
        json={"rating": 5, "comment": "Quick resolution!"},
    )
    assert fb.status_code == 201
    assert fb.json()["rating"] == 5

    # Student notifications + ownership + mark all read
    student_notifs = client.get("/api/notifications/my", headers=student_headers).json()
    assert len(student_notifs["notifications"]) >= 3
    first_notif_id = student_notifs["notifications"][0]["id"]

    # Staff cannot mark student's notification read
    forbidden_notif = client.patch(f"/api/notifications/{first_notif_id}/read", headers=staff_headers)
    assert forbidden_notif.status_code == 403

    read_all = client.patch("/api/notifications/read-all", headers=student_headers)
    assert read_all.status_code == 200
    assert read_all.json()["unread_count"] == 0

    # Admin analytics + SLA configuration
    admin_token, _admin_user = _login(client, "admin@unicare.edu", "Admin@123")
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    analytics = client.get("/api/analytics/summary", headers=admin_headers)
    assert analytics.status_code == 200
    summary = analytics.json()
    assert summary["data_source"] == "database"
    assert summary["total_tickets"] >= 5
    assert summary["feedback_summary"]["count"] >= 1
    assert summary["feedback_summary"]["average_rating"] == 5.0

    sla_update = client.patch(
        "/api/analytics/sla-policies/HIGH",
        headers=admin_headers,
        json={"response_hours": 2, "resolution_hours": 12},
    )
    assert sla_update.status_code == 200
    assert sla_update.json()["policy_source"] == "configured"


def test_edge_cases_expired_jwt_ai_failure_and_empty_analytics(tmp_path: Path, monkeypatch=None):
    client = _make_client(tmp_path)
    student_token, student_user = _login(client, "student@unicare.edu", "Student@123")
    admin_token, _ = _login(client, "admin@unicare.edu", "Admin@123")

    # 1. Expired / tampered JWT -> 401
    bad_token_res = client.get("/api/tickets/my", headers={"Authorization": "Bearer invalid.jwt.token"})
    assert bad_token_res.status_code == 401

    from jose import jwt
    expired_token = jwt.encode(
        {
            "sub": student_user["id"],
            "role": "STUDENT",
            "exp": int((datetime.now(timezone.utc) - timedelta(minutes=5)).timestamp()),
        },
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )
    expired_res = client.get("/api/tickets/my", headers={"Authorization": f"Bearer {expired_token}"})
    assert expired_res.status_code == 401

    # 2. Student cannot access admin analytics or user list -> 403
    assert client.get("/api/analytics/summary", headers={"Authorization": f"Bearer {student_token}"}).status_code == 403
    assert client.get("/api/users", headers={"Authorization": f"Bearer {student_token}"}).status_code == 403

    # 3. AI service failure -> clean 503 (never creates tickets)
    import app.api.v1.ai as ai_api
    orig_fn = ai_api.analyze_concern_for_unicare
    try:
        ai_api.analyze_concern_for_unicare = lambda _msg: (_ for _ in ()).throw(RuntimeError("AI offline"))
        err_res = client.post(
            "/api/ai/analyze",
            headers={"Authorization": f"Bearer {student_token}"},
            json={"message": "My scholarship is delayed."},
        )
        assert err_res.status_code == 503
    finally:
        ai_api.analyze_concern_for_unicare = orig_fn

    # 4. Analytics returns None (not fabricated numbers) when no resolved tickets/feedback exist
    with get_db() as conn:
        conn.execute("DELETE FROM feedback")
        conn.execute("DELETE FROM ticket_assignments")
        conn.execute("DELETE FROM ticket_updates")
        conn.execute("DELETE FROM ai_predictions")
        conn.execute("DELETE FROM tickets")
        conn.commit()

    empty_analytics = client.get("/api/analytics/summary", headers={"Authorization": f"Bearer {admin_token}"})
    assert empty_analytics.status_code == 200
    body = empty_analytics.json()
    assert body["total_tickets"] == 0
    assert body["average_resolution_hours"] is None
    assert body["feedback_summary"]["average_rating"] is None

    # 5. Transactional rollback on grouped creation failure leaves zero partial tickets
    import app.services.ticket_service as ts
    orig_auto = ts.auto_assign_ticket_in_tx
    call_count = {"n": 0}

    def fail_on_second(*args, **kwargs):
        call_count["n"] += 1
        if call_count["n"] == 2:
            raise RuntimeError("Simulated DB failure on second concern")
        return orig_auto(*args, **kwargs)

    try:
        ts.auto_assign_ticket_in_tx = fail_on_second
        try:
            client.post(
                "/api/tickets/batch",
                headers={"Authorization": f"Bearer {student_token}"},
                json={
                    "submission_group_id": "grp-rollback-test",
                    "concerns": [
                        {"title": "Concern 1", "description": "First issue", "category": "financial", "priority": "HIGH", "department_key": "finance"},
                        {"title": "Concern 2", "description": "Second issue", "category": "academic", "priority": "HIGH", "department_key": "academic_affairs"},
                    ],
                },
            )
        except Exception:
            pass
    finally:
        ts.auto_assign_ticket_in_tx = orig_auto

    with get_db() as conn:
        count_after_rollback = conn.execute(
            "SELECT COUNT(*) FROM tickets WHERE submission_group_id = 'grp-rollback-test'"
        ).fetchone()[0]
        assert count_after_rollback == 0


def test_admin_staff_registration_and_login(tmp_path: Path):
    client = _make_client(tmp_path)
    student_token, _ = _login(client, "student@unicare.edu", "Student@123")
    staff_token, _ = _login(client, "staff@unicare.edu", "Staff@123")
    admin_token, _ = _login(client, "admin@unicare.edu", "Admin@123")

    payload = {
        "name": "Priya Nair",
        "email": "priya.nair@campusflow.edu",
        "password": "StaffPassword123!",
        "phone": "+91 98765 00001",
        "department_key": "academic_affairs",
        "staff_title": "Academic Advisor",
        "role": "STAFF",
    }

    # Non-admins (student and staff) are forbidden (403)
    assert client.post(
        "/api/users/staff",
        headers={"Authorization": f"Bearer {student_token}"},
        json=payload,
    ).status_code == 403
    assert client.post(
        "/api/users/staff",
        headers={"Authorization": f"Bearer {staff_token}"},
        json=payload,
    ).status_code == 403

    # Admin successfully creates staff member (201)
    created_res = client.post(
        "/api/users/staff",
        headers={"Authorization": f"Bearer {admin_token}"},
        json=payload,
    )
    assert created_res.status_code == 201, created_res.text
    created_user = created_res.json()["user"]
    assert created_user["email"] == "priya.nair@campusflow.edu"
    assert created_user["role"] == "STAFF"
    assert created_user["department_key"] == "academic_affairs"
    assert created_user["staffTitle"] == "Academic Advisor"
    assert created_user["phone"] == "+91 98765 00001"

    # Duplicate email rejected (400)
    dup_res = client.post(
        "/api/users/staff",
        headers={"Authorization": f"Bearer {admin_token}"},
        json=payload,
    )
    assert dup_res.status_code == 400

    # Invalid department rejected (400)
    bad_dept = client.post(
        "/api/users/staff",
        headers={"Authorization": f"Bearer {admin_token}"},
        json={**payload, "email": "other.staff@campusflow.edu", "department_key": "nonexistent"},
    )
    assert bad_dept.status_code == 400

    # Newly registered staff member can log in and access their department queue
    new_staff_token, new_staff_user = _login(client, "priya.nair@campusflow.edu", "StaffPassword123!")
    assert new_staff_user["role"] == "STAFF"
    assert new_staff_user["department_key"] == "academic_affairs"

    queue_res = client.get(
        "/api/tickets",
        headers={"Authorization": f"Bearer {new_staff_token}"},
    )
    assert queue_res.status_code == 200
    tickets = queue_res.json()["tickets"]
    assert all(t["department_key"] == "academic_affairs" for t in tickets)

    # Admin directory reflects new staff member under STAFF filter
    staff_dir = client.get(
        "/api/users?role=STAFF",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert staff_dir.status_code == 200
    assert any(u["email"] == "priya.nair@campusflow.edu" for u in staff_dir.json()["users"])


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp)
        (p / "1").mkdir()
        test_full_student_to_staff_multi_concern_lifecycle_and_analytics(p / "1")
        (p / "2").mkdir()
        test_edge_cases_expired_jwt_ai_failure_and_empty_analytics(p / "2")
        (p / "3").mkdir()
        test_admin_staff_registration_and_login(p / "3")
    print("test_workflow.py PASSED!")
