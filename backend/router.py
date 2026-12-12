import json
from pathlib import Path

from classifier import analyze_student
from safety import check_safety

BASE_DIR = Path(__file__).resolve().parent


def load_departments():
    path = BASE_DIR / "departments.json"
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    if isinstance(data, dict):
        return data["departments"]
    return data


def _format_wait_label(wait_days: int) -> str:
    return "Demo: today" if wait_days == 0 else f"Demo: {wait_days} day(s)"


def route_student(message: str, selected_priority: str | None = None) -> dict:
    # 1. Conservative pre-LLM safety check
    safety_result = check_safety(message)
    if safety_result["urgent_help_required"]:
        return {
            "urgent_help_required": True,
            "emergency_resources": safety_result["emergency_resources"],
            "analysis_mode": "safety_gateway",
            "concerns": [],
            "primary_concern": None,
            "needs_clarification": False,
            "clarification_question": None,
            "draft_summary": None,
            "primary_support": None,
            "additional_support": [],
            "interim_support": [],
            "is_demo_data": True,
        }

    # 2. Hybrid AI + deterministic rule fallback classification
    analysis = analyze_student(message)

    # Apply student's explicitly selected priority
    if selected_priority is not None:
        detected_categories = [concern.category for concern in analysis.concerns]
        if selected_priority not in detected_categories:
            raise ValueError("Selected priority must match a detected concern")

        analysis.primary_concern = selected_priority
        analysis.needs_clarification = False
        analysis.clarification_question = None

    result = {
        "urgent_help_required": False,
        "emergency_resources": None,
        "analysis_mode": analysis.analysis_mode,
        "concerns": [concern.model_dump() for concern in analysis.concerns],
        "primary_concern": analysis.primary_concern,
        "needs_clarification": analysis.needs_clarification,
        "clarification_question": analysis.clarification_question,
        "draft_summary": analysis.draft_summary,
        "primary_support": None,
        "additional_support": [],
        "interim_support": [],
        "is_demo_data": True,
    }

    # Wait for clarification before finalizing recommendations
    if analysis.needs_clarification:
        return result

    departments = load_departments()
    evidence = {concern.category: concern.evidence for concern in analysis.concerns}

    for department in departments:
        category = department["category"]
        if category not in evidence:
            continue

        recommendation = {
            "id": department["id"],
            "name": department["name"],
            "category": category,
            "description": department["description"],
            "services": department["services"],
            "wait_days": department["wait_days"],
            "availability_label": _format_wait_label(department["wait_days"]),
            "reason": f"Recommended because you mentioned: {evidence[category]}",
            "is_demo_data": True,
        }

        if category == analysis.primary_concern:
            if result["primary_support"] is None:
                result["primary_support"] = recommendation
            else:
                result["additional_support"].append(recommendation)
        else:
            result["additional_support"].append(recommendation)

    # Add interim wellbeing support if counselling has a longer wait (Two-Clock model)
    counselling = next(
        (d for d in departments if d["name"] == "Counselling and Mental Health"),
        None,
    )
    wellbeing = next(
        (d for d in departments if d["name"] == "Student Wellbeing Centre"),
        None,
    )

    if (
        "wellbeing" in evidence
        and counselling is not None
        and wellbeing is not None
        and counselling["wait_days"] > wellbeing["wait_days"]
    ):
        result["interim_support"].append({
            "id": wellbeing["id"],
            "name": wellbeing["name"],
            "category": wellbeing["category"],
            "wait_days": wellbeing["wait_days"],
            "availability_label": _format_wait_label(wellbeing["wait_days"]),
            "specialist_wait_days": counselling["wait_days"],
            "reason": (
                "Earlier first-contact wellbeing support is available while waiting "
                f"for a specialist counselling appointment (demo wait: {counselling['wait_days']} days). "
                "This is interim guidance, not a replacement for professional care."
            ),
            "is_demo_data": True,
        })

    # Avoid showing the same department in multiple sections
    interim_ids = {d["id"] for d in result["interim_support"]}
    result["additional_support"] = [
        d for d in result["additional_support"] if d["id"] not in interim_ids
    ]

    # Sort additional support by simulated waiting time
    result["additional_support"].sort(key=lambda d: d["wait_days"])

    return result


if __name__ == "__main__":
    message = input("Enter student message: ")
    priority = input("Selected priority (press Enter to skip): ").strip()
    result = route_student(message, priority if priority else None)
    print(json.dumps(result, indent=2))
