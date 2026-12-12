import json
import re
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

# Extra common student phrases supplementing departments.json keywords
EXTRA_CATEGORY_TERMS = {
    "academic": [
        "failing", "failed", "class", "classes", "course", "courses",
        "assignment", "exam", "homework", "professor", "missed", "falling behind",
        "backlog", "credits", "semester", "gpa", "study", "lecture",
    ],
    "financial": [
        "fee", "fees", "pay", "paying", "rent", "broke", "afford",
        "loan", "bursary", "stipend", "debt", "tuition", "finances",
    ],
    "wellbeing": [
        "overwhelmed", "anxious", "panic", "sleep", "burnout", "burned out",
        "depressed", "hopeless", "crying", "stressed", "exhausted", "mental",
        "counselling", "counseling", "therapist", "cope", "coping",
    ],
    "housing": [
        "dorm", "evict", "eviction", "landlord", "flat", "apartment",
        "mess", "warden", "move out",
    ],
    "physical_health": [
        "pain", "doctor", "clinic", "headache", "migraine", "hospital",
        "medicine", "unwell", "vomiting", "flu",
    ],
    "accessibility": [
        "disabled", "adhd", "dyslexia", "extra time", "wheelchair",
        "chronic", "learning support", "special needs",
    ],
    "grievance": [
        "bully", "harassed", "assault", "abuse", "threatened", "stalking",
        "ragging", "bias", "unsafe", "misconduct",
    ],
    "career": [
        "interview", "cv", "placed", "unemployed", "offer", "recruiter",
        "career", "work",
    ],
    "international": [
        "i-20", "opt", "cpt", "homesick", "foreign", "embassy",
        "travel", "permit",
    ],
    "peer_support": [
        "no friends", "alone", "belong", "talk to another student", "peer",
    ],
    "general": [
        "confused", "don't know", "dont know", "not sure", "whom to talk",
        "who to contact", "lost", "difficult time",
    ],
}

FRIENDLY_LABELS = {
    "academic": "academic support",
    "financial": "financial assistance",
    "wellbeing": "wellbeing support",
    "housing": "housing and accommodation",
    "physical_health": "physical health",
    "accessibility": "accessibility accommodations",
    "grievance": "grievance or safeguarding",
    "career": "career guidance",
    "international": "international student support",
    "peer_support": "peer support",
    "general": "general student guidance",
}


def _load_department_keywords() -> dict[str, list[str]]:
    path = BASE_DIR / "departments.json"
    with open(path, "r", encoding="utf-8") as f:
        data = json.load(f)
    departments = data["departments"] if isinstance(data, dict) else data

    mapping: dict[str, list[str]] = {}
    for dept in departments:
        cat = dept["category"]
        terms = list(dept.get("keywords", [])) + EXTRA_CATEGORY_TERMS.get(cat, [])
        # Deduplicate while preserving order
        existing = mapping.setdefault(cat, [])
        for term in terms:
            if term.lower() not in existing:
                existing.append(term.lower())
    return mapping


def _find_exact_matches(message: str, terms: list[str]) -> list[str]:
    matches: list[str] = []
    for term in terms:
        pattern = r"\b" + re.escape(term) + r"\b"
        m = re.search(pattern, message, flags=re.IGNORECASE)
        if m:
            exact = message[m.start():m.end()]
            if exact not in matches:
                matches.append(exact)
    return matches


def build_draft_summary(concerns: list[dict]) -> str:
    """Create a neutral, editable summary from detected concern categories."""
    cats = [c["category"] for c in concerns if c["category"] != "general"]
    if not cats:
        return (
            "The student is experiencing general difficulties at university and "
            "would appreciate guidance on which support team to speak with."
        )
    readable = [FRIENDLY_LABELS.get(c, c) for c in cats]
    if len(readable) == 1:
        joined = readable[0]
    elif len(readable) == 2:
        joined = f"{readable[0]} and {readable[1]}"
    else:
        joined = ", ".join(readable[:-1]) + f", and {readable[-1]}"
    return (
        f"The student is requesting guidance related to {joined}, and would "
        "appreciate an initial conversation about next steps."
    )


def analyze_student_rules(message: str) -> dict:
    """
    Deterministic rule-based fallback classifier.
    Returns a dict matching StudentAnalysis schema + draft_summary.
    """
    dept_keywords = _load_department_keywords()
    concerns: list[dict] = []

    for category, terms in dept_keywords.items():
        if category == "general":
            continue
        matched = _find_exact_matches(message, terms)
        if matched:
            concerns.append({
                "category": category,
                "evidence": "; ".join(matched[:3]),
            })

    # If no specific domain matched, check if vague/general or default to general
    if not concerns:
        general_matched = _find_exact_matches(message, dept_keywords.get("general", []))
        evidence = "; ".join(general_matched[:2]) if general_matched else message.strip()[:80]
        concerns.append({"category": "general", "evidence": evidence})
        return {
            "concerns": concerns,
            "primary_concern": None,
            "needs_clarification": True,
            "clarification_question": (
                "Could you share a little more about whether your main concern is "
                "related to academics, finances, wellbeing, housing, or something else?"
            ),
            "draft_summary": build_draft_summary(concerns),
            "analysis_mode": "rule_fallback",
        }

    # Note: Keep Student Wellbeing Centre vs Counselling under "wellbeing",
    # and handle explicit priority vs multi-concern clarification just like classifier.py.
    if len(concerns) == 1:
        return {
            "concerns": concerns,
            "primary_concern": concerns[0]["category"],
            "needs_clarification": False,
            "clarification_question": None,
            "draft_summary": build_draft_summary(concerns),
            "analysis_mode": "rule_fallback",
        }

    labels = [FRIENDLY_LABELS.get(c["category"], c["category"]) for c in concerns]
    options = ", ".join(labels[:-1]) + f", or {labels[-1]}"
    return {
        "concerns": concerns,
        "primary_concern": None,
        "needs_clarification": True,
        "clarification_question": (
            f"You mentioned multiple concerns ({options}). "
            "Which one would you like to prioritize first?"
        ),
        "draft_summary": build_draft_summary(concerns),
        "analysis_mode": "rule_fallback",
    }
