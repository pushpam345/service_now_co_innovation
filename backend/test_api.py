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

import main
import referrals


def _setup_temp_db(tmp_path: Path):
    referrals.DB_PATH = tmp_path / "test_compass.db"


def test_direct_handlers(tmp_path: Path):
    _setup_temp_db(tmp_path)

    assert main.health() == {"status": "ok"}

    svc = main.get_services()
    assert svc["is_demo_data"] is True
    assert len(svc["services"]) == 12

    # 1. Safety gateway bypass
    urgent = main.triage(
        main.TriageRequest(message="I feel hopeless and I want to hurt myself tonight.")
    )
    assert urgent["urgent_help_required"] is True
    assert urgent["analysis_mode"] == "safety_gateway"
    assert urgent["emergency_resources"] is not None
    assert urgent["primary_support"] is None

    # 2. Multi-concern fallback -> asks clarification first
    msg = (
        "I'm worried about paying my semester fees, I've missed several classes, "
        "and I feel overwhelmed."
    )
    b1 = main.triage(main.TriageRequest(message=msg))
    assert b1["urgent_help_required"] is False
    assert b1["analysis_mode"] == "rule_fallback"
    assert b1["needs_clarification"] is True
    detected = {c["category"] for c in b1["concerns"]}
    assert {"financial", "academic", "wellbeing"}.issubset(detected)
    assert b1["draft_summary"]

    # 3. With student-selected priority -> primary + additional + interim wellbeing
    b2 = main.triage(main.TriageRequest(message=msg, selected_priority="financial"))
    assert b2["needs_clarification"] is False
    assert b2["primary_support"]["category"] == "financial"
    assert len(b2["additional_support"]) >= 2
    assert len(b2["interim_support"]) == 1
    assert b2["interim_support"][0]["name"] == "Student Wellbeing Centre"
    assert b2["interim_support"][0]["specialist_wait_days"] == 21

    # 4. Ambiguous input -> asks clarification
    amb = main.triage(main.TriageRequest(message="College has become really difficult lately."))
    assert amb["needs_clarification"] is True
    assert amb["clarification_question"]

    # 5. Referral requires explicit consent
    try:
        main.post_referral(
            main.ReferralCreateRequest(
                department_id=2,
                selected_categories=["financial"],
                shared_summary="Needs guidance on semester fees.",
                preferred_contact="private_university_email",
                consent=False,
            )
        )
        raise AssertionError("Expected HTTPException when consent=False")
    except HTTPException as exc:
        assert exc.status_code == 400

    # 6. Referral creation + lookup + demo status transition
    ref = main.post_referral(
        main.ReferralCreateRequest(
            department_id=2,
            selected_categories=["financial"],
            shared_summary="Needs guidance on semester fees.",
            preferred_contact="private_university_email",
            consent=True,
        )
    )
    ref_id = ref["referral_id"]
    assert ref["status"] == "Submitted"
    assert ref["consent_granted"] is True

    got = main.get_single_referral(ref_id)
    assert got["shared_summary"] == "Needs guidance on semester fees."

    listed = main.get_all_referrals()
    assert any(r["referral_id"] == ref_id for r in listed["referrals"])

    patched = main.patch_demo_referral_status(
        ref_id, main.ReferralStatusPatchRequest(status="Acknowledged")
    )
    assert patched["status"] == "Acknowledged"


def test_live_http_server():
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
                with urllib.request.urlopen(f"{base}/health", timeout=1) as resp:
                    if resp.status == 200:
                        break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Uvicorn test server failed to start")

        with urllib.request.urlopen(f"{base}/api/services", timeout=2) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            assert len(data["services"]) == 12

        req = urllib.request.Request(
            f"{base}/api/triage",
            data=json.dumps({
                "message": "I'm worried about semester fees and missing classes",
                "selected_priority": "financial",
            }).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=2) as resp:
            triage_data = json.loads(resp.read().decode("utf-8"))
            assert triage_data["primary_support"]["category"] == "financial"
    finally:
        proc.terminate()
        proc.wait(timeout=5)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as d:
        test_direct_handlers(Path(d))
    test_live_http_server()
    print("ALL BACKEND HANDLER + LIVE HTTP TESTS PASSED!")
