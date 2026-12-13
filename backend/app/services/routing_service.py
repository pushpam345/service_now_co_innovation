"""Centralized department routing service (Student 5)."""

from typing import Any

# Maps AI / category aliases to canonical department keys in the `departments` table.
# Database IDs are never hardcoded; keys are resolved dynamically against active DB rows.
RECOMMENDATION_ALIASES: dict[str, str] = {
    "academic": "academic_affairs",
    "academic_affairs": "academic_affairs",
    "examination": "academic_affairs",
    "financial": "finance",
    "finance": "finance",
    "wellbeing": "student_wellbeing",
    "student_wellbeing": "student_wellbeing",
    "counselling": "student_wellbeing",
    "counseling": "student_wellbeing",
    "housing": "student_welfare",
    "hostel": "student_welfare",
    "student_welfare": "student_welfare",
    "peer_support": "student_welfare",
    "peer support": "student_welfare",
    "physical_health": "health_services",
    "physical health": "health_services",
    "health_services": "health_services",
    "medical": "health_services",
    "accessibility": "accessibility_services",
    "accessibility_services": "accessibility_services",
    "grievance": "student_grievance_cell",
    "student_grievance_cell": "student_grievance_cell",
    "career": "career_services",
    "career_services": "career_services",
    "placement": "career_services",
    "international": "international_relations",
    "international student support": "international_relations",
    "international_student_support": "international_relations",
    "international_relations": "international_relations",
    "general": "student_support",
    "student_support": "student_support",
}

FALLBACK_DEPARTMENT_KEY = "student_support"


def normalize_department_key(
    recommended_department_key: str | None,
    category: str | None = None,
) -> str | None:
    """Resolve an incoming department recommendation or category into a canonical key."""
    for raw in (recommended_department_key, category):
        if not raw or not isinstance(raw, str):
            continue
        cleaned = raw.strip().lower().replace("-", "_")
        if not cleaned:
            continue
        if cleaned in RECOMMENDATION_ALIASES:
            return RECOMMENDATION_ALIASES[cleaned]
        underscore_key = cleaned.replace(" ", "_")
        if underscore_key in RECOMMENDATION_ALIASES:
            return RECOMMENDATION_ALIASES[underscore_key]
        return underscore_key
    return None


def resolve_department_routing(
    conn: Any,
    recommended_department_key: str | None,
    category: str | None = None,
    *,
    strict: bool = False,
) -> dict[str, Any]:
    """
    Map an AI or user department recommendation to a real, active database department.

    - Looks up the department by canonical key in `departments` (no hardcoded IDs).
    - Validates existence and `is_active = true`.
    - When missing, unknown, or inactive (and `strict=False`), falls back to the active
      general support / admin-review queue and flags `requires_human_review = True`.
    """
    candidate_key = normalize_department_key(recommended_department_key, category)

    if candidate_key:
        row = conn.execute(
            "SELECT * FROM departments WHERE lower(key) = ? LIMIT 1",
            (candidate_key,),
        ).fetchone()
        if row is not None and bool(row["is_active"]):
            return {
                "department_id": row["id"],
                "department_key": row["key"],
                "department_name": row["name"],
                "wait_days": row["wait_days"],
                "is_fallback": False,
                "requires_human_review": False,
                "routing_reason": f"Routed to active department '{row['name']}'.",
            }
        reason = (
            f"Recommended department '{recommended_department_key}' is inactive."
            if row is not None
            else f"Recommended department '{recommended_department_key or category or ''}' was not found."
        )
    else:
        reason = "No department recommendation was provided."

    if strict:
        raise ValueError(reason)

    # Safe fallback: active general support department, else unassigned admin review.
    fallback_row = conn.execute(
        "SELECT * FROM departments WHERE key = ? AND is_active = true LIMIT 1",
        (FALLBACK_DEPARTMENT_KEY,),
    ).fetchone()
    if fallback_row is not None:
        return {
            "department_id": fallback_row["id"],
            "department_key": fallback_row["key"],
            "department_name": fallback_row["name"],
            "wait_days": fallback_row["wait_days"],
            "is_fallback": True,
            "requires_human_review": True,
            "routing_reason": f"{reason} Routed to fallback queue '{fallback_row['name']}' for admin review.",
        }

    return {
        "department_id": None,
        "department_key": "unassigned",
        "department_name": "Unassigned (Admin Review)",
        "wait_days": None,
        "is_fallback": True,
        "requires_human_review": True,
        "routing_reason": f"{reason} Placed in unassigned admin-review queue because no active fallback department exists.",
    }
