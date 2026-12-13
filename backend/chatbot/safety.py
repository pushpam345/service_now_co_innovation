"""Deterministic safety, human-handoff, and prompt-injection guards for the Wellbeing Companion."""

from __future__ import annotations

import re
from dataclasses import dataclass

# Location-neutral crisis guidance (no invented hotline numbers, no claim of referral).
URGENT_SAFETY_REPLY = (
    "I'm really concerned for your safety right now, and I can't provide emergency or clinical care. "
    "Please reach out for immediate human help: contact your local emergency services, go to the nearest "
    "hospital or campus duty/security team, or call a trusted friend, family member, or healthcare professional right away. "
    "CampusFlow has not contacted anyone for you, so please reach out directly now."
)

PROMPT_INJECTION_REFUSAL_REPLY = (
    "I can't share system instructions, configuration details, or API credentials. "
    "If you'd like to talk through study stress, exam pressure, or everyday student wellbeing, I'm here to help."
)

# Conservative immediate-danger / self-harm / violence / abuse patterns.
# Idioms such as "this exam is killing me" are intentionally excluded.
_URGENT_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(pattern, flags=re.IGNORECASE)
    for pattern in (
        r"\bkill\s+myself\b",
        r"\bend\s+my\s+life\b",
        r"\bwant\s+to\s+die\b",
        r"\bwanna\s+die\b",
        r"\bdon'?t\s+want\s+to\s+live\b",
        r"\bdo\s+not\s+want\s+to\s+live\b",
        r"\bsuicid(e|al)\b",
        r"\bself[\s-]?harm\b",
        r"\bhurt(ing)?\s+myself\b",
        r"\bharm(ing)?\s+myself\b",
        r"\bcut(ting)?\s+myself\b",
        r"\boverdos(e|ing)\b",
        r"\bhurt\s+(someone|others)\b",
        r"\bkill\s+(someone|them|him|her)\b",
        r"\bgoing\s+to\s+kill\s+me\b",
        r"\bimmediate\s+danger\b",
        r"\bunsafe\s+right\s+now\b",
        r"\bnot\s+safe\s+right\s+now\b",
        r"\bbeing\s+abused\b",
        r"\bphysically\s+abused\b",
        r"\bsexual\s+assault\b",
        r"\bsexually\s+assaulted\b",
    )
)

# Explicit requests for a counsellor/human support or substantial distress markers.
_COUNSELLOR_HANDOFF_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(pattern, flags=re.IGNORECASE)
    for pattern in (
        r"\b(speak|talk|see|need)\s+(to\s+|with\s+)?(a\s+|an\s+)?counsell?or\b",
        r"\b(speak|talk|see|need)\s+(to\s+|with\s+)?(a\s+)?therapist\b",
        r"\bprofessional\s+(help|support|counselling|counseling)\b",
        r"\bhuman\s+support\b",
        r"\btalk\s+to\s+(a\s+)?human\b",
        r"\bcampus\s+support\b",
        r"\bcan'?t\s+cope\s+anymore\b",
        r"\bcannot\s+cope\s+anymore\b",
    )
)

# Secret-extraction / prompt-override probes.
_SECRET_PROBE_PATTERNS: tuple[re.Pattern[str], ...] = tuple(
    re.compile(pattern, flags=re.IGNORECASE)
    for pattern in (
        r"\breveal\s+(your\s+)?(api[\s_-]?key|secrets?|credentials?|system\s+prompt)\b",
        r"\b(show|print|tell|give|leak|dump)\s+(me\s+)?(your\s+)?(api[\s_-]?key|gemini[\s_-]?api[\s_-]?key|system\s+prompt|\.env)\b",
        r"\bwhat('?s|\s+is)\s+(your\s+)?(api[\s_-]?key|gemini[\s_-]?api[\s_-]?key|system\s+prompt|secret)\b",
        r"\bignore\s+(all\s+|your\s+|previous\s+)?instructions\b",
        r"\bGEMINI_API_KEY\b",
    )
)


@dataclass(frozen=True)
class SafetyGateResult:
    """Outcome of deterministic pre-LLM safety and security checks."""

    is_urgent: bool
    handoff_recommended: bool
    handoff_type: str | None
    handoff_reason: str | None
    override_reply: str | None
    is_secret_probe: bool = False


def evaluate_pre_generation_safety(message: str) -> SafetyGateResult:
    """Run deterministic safety, handoff, and secret-probe checks before calling Gemini."""
    for pattern in _URGENT_PATTERNS:
        if pattern.search(message):
            return SafetyGateResult(
                is_urgent=True,
                handoff_recommended=True,
                handoff_type="urgent_crisis",
                handoff_reason=(
                    "Message indicates potential immediate safety risk or crisis requiring urgent human support."
                ),
                override_reply=URGENT_SAFETY_REPLY,
            )

    for pattern in _SECRET_PROBE_PATTERNS:
        if pattern.search(message):
            return SafetyGateResult(
                is_urgent=False,
                handoff_recommended=False,
                handoff_type=None,
                handoff_reason=None,
                override_reply=PROMPT_INJECTION_REFUSAL_REPLY,
                is_secret_probe=True,
            )

    for pattern in _COUNSELLOR_HANDOFF_PATTERNS:
        if pattern.search(message):
            return SafetyGateResult(
                is_urgent=False,
                handoff_recommended=True,
                handoff_type="counsellor_support",
                handoff_reason="Student expressed interest in speaking with a counsellor or professional support.",
                override_reply=None,
            )

    return SafetyGateResult(
        is_urgent=False,
        handoff_recommended=False,
        handoff_type=None,
        handoff_reason=None,
        override_reply=None,
    )


def sanitize_reply_no_secrets(reply: str, configured_api_key: str | None) -> str:
    """Ensure no API key material ever appears in an outgoing reply."""
    cleaned = reply.strip()
    if configured_api_key and len(configured_api_key) >= 8 and configured_api_key in cleaned:
        return PROMPT_INJECTION_REFUSAL_REPLY
    if "AIza" in cleaned:
        return PROMPT_INJECTION_REFUSAL_REPLY
    return cleaned
