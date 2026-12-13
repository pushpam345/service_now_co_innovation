"""FastAPI APIRouter for the CampusFlow Wellbeing Companion."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from chatbot.schemas import (
    CompanionChatRequest,
    CompanionChatResponse,
    SessionDeleteResponse,
)
from chatbot.service import (
    CompanionServiceError,
    delete_companion_session,
    generate_companion_reply,
)

router = APIRouter(prefix="/api/companion", tags=["Wellbeing Companion"])


@router.post("/chat", response_model=CompanionChatResponse)
def companion_chat(payload: CompanionChatRequest) -> CompanionChatResponse:
    """Have a supportive, non-clinical multi-turn wellbeing conversation."""
    try:
        return generate_companion_reply(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except CompanionServiceError as exc:
        raise HTTPException(
            status_code=503,
            detail="Wellbeing companion is temporarily unavailable.",
        ) from exc


@router.delete("/sessions/{session_id}", response_model=SessionDeleteResponse)
def companion_delete_session(session_id: str) -> SessionDeleteResponse:
    """Clear an in-memory conversation session."""
    deleted = delete_companion_session(session_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Session not found")
    return SessionDeleteResponse(
        session_id=session_id,
        deleted=True,
        message="Companion session cleared.",
    )
