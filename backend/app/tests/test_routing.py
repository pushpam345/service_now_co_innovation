"""Tests for centralized database-backed department routing (Student 5)."""

import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[2]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import pytest
from app.core.config import settings
from app.database.connection import get_db, init_db
from app.services.routing_service import resolve_department_routing


def _init_temp_db(tmp_path: Path) -> None:
    settings.DB_PATH = tmp_path / "routing_test.db"
    init_db()


def test_routing_maps_to_real_database_department_ids(tmp_path: Path):
    _init_temp_db(tmp_path)
    with get_db() as conn:
        finance_row = conn.execute("SELECT id, key, name FROM departments WHERE key = 'finance'").fetchone()
        routed = resolve_department_routing(conn, "finance", "financial")
        assert routed["department_id"] == finance_row["id"]
        assert routed["department_key"] == "finance"
        assert routed["department_name"] == finance_row["name"]
        assert routed["is_fallback"] is False
        assert routed["requires_human_review"] is False


def test_routing_resolves_category_and_display_aliases(tmp_path: Path):
    _init_temp_db(tmp_path)
    with get_db() as conn:
        routed_intl = resolve_department_routing(conn, None, "international student support")
        assert routed_intl["department_key"] == "international_relations"
        assert routed_intl["department_id"] is not None
        assert routed_intl["is_fallback"] is False

        routed_health = resolve_department_routing(conn, "physical health", None)
        assert routed_health["department_key"] == "health_services"
        assert routed_health["is_fallback"] is False


def test_routing_unknown_or_missing_uses_safe_fallback(tmp_path: Path):
    _init_temp_db(tmp_path)
    with get_db() as conn:
        routed_unknown = resolve_department_routing(conn, "non_existent_dept", "unknown_cat")
        assert routed_unknown["department_key"] == "student_support"
        assert routed_unknown["department_id"] is not None
        assert routed_unknown["is_fallback"] is True
        assert routed_unknown["requires_human_review"] is True

        routed_empty = resolve_department_routing(conn, "", "")
        assert routed_empty["department_key"] == "student_support"
        assert routed_empty["is_fallback"] is True


def test_routing_inactive_department_falls_back_to_active_or_unassigned(tmp_path: Path):
    _init_temp_db(tmp_path)
    with get_db() as conn:
        conn.execute("UPDATE departments SET is_active = false WHERE key = 'finance'")
        conn.commit()

        routed = resolve_department_routing(conn, "finance", "financial")
        assert routed["department_key"] == "student_support"
        assert routed["is_fallback"] is True
        assert routed["requires_human_review"] is True

        # Strict mode must reject inactive department
        with pytest.raises(ValueError):
            resolve_department_routing(conn, "finance", strict=True)

        # If fallback itself is also inactive, route to unassigned admin-review queue
        conn.execute("UPDATE departments SET is_active = false WHERE key = 'student_support'")
        conn.commit()
        unassigned = resolve_department_routing(conn, "finance", "financial")
        assert unassigned["department_id"] is None
        assert unassigned["department_key"] == "unassigned"
        assert unassigned["is_fallback"] is True
        assert unassigned["requires_human_review"] is True


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:
        p = Path(tmp)
        test_routing_maps_to_real_database_department_ids(p / "1")
        (p / "2").mkdir()
        test_routing_resolves_category_and_display_aliases(p / "2")
        (p / "3").mkdir()
        test_routing_unknown_or_missing_uses_safe_fallback(p / "3")
        (p / "4").mkdir()
        test_routing_inactive_department_falls_back_to_active_or_unassigned(p / "4")
    print("test_routing.py PASSED!")
