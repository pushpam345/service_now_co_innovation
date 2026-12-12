import re

from classifier import analyze_student
from safety import check_safety

CATEGORY_TO_DEPT_KEY = {
    "academic": ("academic_affairs", "academic_support", "MEDIUM", False),
    "financial": ("finance", "financial_assistance", "HIGH", False),
    "wellbeing": ("student_wellbeing", "wellbeing_support", "HIGH", True),
    "housing": ("student_welfare", "hostel_support", "MEDIUM", False),
    "physical_health": ("health_services", "health_support", "MEDIUM", True),
    "accessibility": ("accessibility_services", "accessibility_support", "MEDIUM", True),
    "grievance": ("student_grievance_cell", "student_grievance", "HIGH", True),
    "career": ("career_services", "career_guidance", "MEDIUM", False),
    "international": ("international_relations", "international_support", "MEDIUM", False),
    "peer_support": ("student_welfare", "peer_support", "LOW", False),
    "general": ("student_support", "general_support", "MEDIUM", True),
}

DISPLAY_CATEGORY = {
    "academic": "academic",
    "financial": "financial",
    "wellbeing": "wellbeing",
    "housing": "housing",
    "physical_health": "physical health",
    "accessibility": "accessibility",
    "grievance": "grievance",
    "career": "career",
    "international": "international student support",
    "peer_support": "peer support",
    "general": "general",
}


def analyze_concern_for_unicare(message: str) -> dict:
    """
    Implements POST /api/ai/analyze matching UniCare_AI_Five_Member_Task_Division.md
    and frontend/src/services/aiService.js.
    """
    safety = check_safety(message)
    if safety["urgent_help_required"]:
        return {
            "requires_clarification": False,
            "clarification_question": None,
            "summary": "Student message contains urgent safety language requiring immediate human review.",
            "urgent_help_required": True,
            "emergency_resources": safety["emergency_resources"],
            "analysis_mode": "safety_gateway",
            "concerns": [
                {
                    "category": "wellbeing",
                    "subcategory": "urgent_safety_review",
                    "priority_recommendation": "URGENT",
                    "confidence": 0.99,
                    "recommended_department_key": "student_wellbeing",
                    "evidence": [message.strip()[:120]],
                    "requires_human_review": True,
                }
            ],
        }

    analysis = analyze_student(message)
    urgent_language = bool(
        re.search(r"\b(today|tomorrow|deadline|urgent|immediately|blocked)\b", message, re.I)
    )

    concerns_out: list[dict] = []
    for item in analysis.concerns:
        dept_key, subcat, base_prio, human_rev = CATEGORY_TO_DEPT_KEY.get(
            item.category,
            ("student_support", "general_support", "MEDIUM", True),
        )
        priority = "HIGH" if (urgent_language and base_prio == "MEDIUM") else base_prio
        confidence = 0.88 if analysis.analysis_mode == "llm" else 0.78
        if item.category == "general":
            confidence = 0.56

        evidence_list = [
            part.strip()
            for part in item.evidence.split(";")
            if part.strip()
        ]
        concerns_out.append({
            "category": DISPLAY_CATEGORY.get(item.category, item.category),
            "subcategory": subcat,
            "priority_recommendation": priority,
            "confidence": confidence,
            "recommended_department_key": dept_key,
            "evidence": evidence_list,
            "requires_human_review": human_rev,
        })

    # If the student wrote a clear multi-concern message (like scholarship + exam blocked),
    # let them review and submit both concerns unless message is truly vague (<22 chars or general-only).
    only_general = len(concerns_out) == 1 and concerns_out[0]["category"] == "general"
    requires_clarification = only_general or len(message.strip()) < 22
    clarification_q = (
        analysis.clarification_question
        if requires_clarification and analysis.clarification_question
        else (
            "Could you share a little more detail about what happened and what support would help you move forward?"
            if requires_clarification
            else None
        )
    )

    return {
        "requires_clarification": requires_clarification,
        "clarification_question": clarification_q,
        "summary": analysis.draft_summary or message.strip()[:160],
        "concerns": concerns_out,
        "urgent_help_required": False,
        "emergency_resources": None,
        "analysis_mode": analysis.analysis_mode,
    }
