import re

URGENT_PATTERNS = [
    r"\bkill\s+myself\b",
    r"\bend\s+my\s+life\b",
    r"\bsuicid(e|al)\b",
    r"\bhurt\s+myself\b",
    r"\bself[\s-]?harm\b",
    r"\bdo\s+not\s+want\s+to\s+live\b",
    r"\bdon'?t\s+want\s+to\s+live\b",
    r"\bhurt\s+someone\b",
    r"\bimmediate\s+danger\b",
    r"\bunsafe\s+right\s+now\b",
    r"\boverdos(e|ing)\b",
]

EMERGENCY_RESOURCES = {
    "notice": (
        "Compass is a support navigation tool, not an emergency or clinical service. "
        "If you are in immediate danger or worried you might hurt yourself or someone else, "
        "please reach immediate human help right now."
    ),
    "contacts": [
        {
            "label": "Campus Emergency / Security (Demo)",
            "action": "Call Campus 24/7 Duty Desk: +1-555-0100 (Demo)",
            "available": "24/7",
        },
        {
            "label": "National Crisis Lifeline",
            "action": "Call or text 988 (US/Canada) or local emergency services (911 / 112 / 999)",
            "available": "24/7",
        },
        {
            "label": "On-Call Student Support Officer (Demo)",
            "action": "Walk into Student Wellbeing Centre or request immediate human callback",
            "available": "Same-day urgent response",
        },
    ],
}


def check_safety(message: str) -> dict:
    """
    Conservative pre-LLM check for explicit immediate-danger language.
    Returns whether urgent human escalation should bypass normal triage.
    """
    text = message.lower()
    for pattern in URGENT_PATTERNS:
        if re.search(pattern, text):
            return {
                "urgent_help_required": True,
                "matched_signal": True,
                "emergency_resources": EMERGENCY_RESOURCES,
            }

    return {
        "urgent_help_required": False,
        "matched_signal": False,
        "emergency_resources": None,
    }
