"""Pydantic request, response, and internal model schemas for the Wellbeing Companion."""

from __future__ import annotations

import re
from pydantic import BaseModel, ConfigDict, Field, field_validator

MAX_MESSAGE_LENGTH = 2000
MAX_SESSION_ID_LENGTH = 128
_SESSION_ID_RE = re.compile(r"^[A-Za-z0-9_-]+$")


class CompanionChatRequest(BaseModel):
    """Input payload for POST /api/companion/chat."""

    model_config = ConfigDict(extra="forbid")

    message: str = Field(..., min_length=1, max_length=MAX_MESSAGE_LENGTH)
    session_id: str | None = Field(default=None, max_length=MAX_SESSION_ID_LENGTH)

    @field_validator("message")
    @classmethod
    def validate_non_empty_message(cls, value: str) -> str:
        """Reject whitespace-only student messages."""
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Message cannot be empty or whitespace.")
        return cleaned

    @field_validator("session_id")
    @classmethod
    def validate_session_id(cls, value: str | None) -> str | None:
        """Normalize empty session_id or enforce safe opaque format."""
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if not _SESSION_ID_RE.match(cleaned):
            raise ValueError("Invalid session_id format.")
        return cleaned


class CompanionChatResponse(BaseModel):
    """Structured response returned by POST /api/companion/chat."""

    model_config = ConfigDict(extra="forbid")

    session_id: str
    reply: str
    handoff_recommended: bool
    handoff_type: str | None = None
    handoff_reason: str | None = None
    is_urgent: bool


class SessionDeleteResponse(BaseModel):
    """Response returned when clearing a companion session."""

    model_config = ConfigDict(extra="forbid")

    session_id: str
    deleted: bool
    message: str


class CompanionModelOutput(BaseModel):
    """Internal structured JSON schema expected from Gemini."""

    model_config = ConfigDict(extra="ignore")

    reply: str = Field(..., min_length=1)
    suggest_handoff: bool = False
    handoff_reason: str | None = None
