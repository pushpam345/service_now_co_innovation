"""Gemini conversation orchestration and bounded in-memory session store."""

from __future__ import annotations

import os
import secrets
import threading
import time
from collections import OrderedDict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from google import genai
from google.genai import types
from pydantic import ValidationError

from chatbot.prompts import ChatTurn, build_companion_prompt
from chatbot.safety import evaluate_pre_generation_safety, sanitize_reply_no_secrets
from chatbot.schemas import (
    CompanionChatRequest,
    CompanionChatResponse,
    CompanionModelOutput,
)

BASE_DIR = Path(__file__).resolve().parents[1]
DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite"
GEMINI_TIMEOUT_MS = 15_000
MAX_RETRIES = 1

MAX_SESSIONS = 500
MAX_HISTORY_TURNS = 12  # 6 student + 6 companion turns
SESSION_TTL_SECONDS = 3600


class CompanionServiceError(Exception):
    """Raised when the Gemini companion service is unavailable or returns invalid output."""


@dataclass
class _SessionRecord:
    turns: list[ChatTurn] = field(default_factory=list)
    updated_at: float = field(default_factory=time.monotonic)


class InMemorySessionStore:
    """Thread-safe bounded in-memory session store (prototype only; resets on restart)."""

    def __init__(
        self,
        *,
        max_sessions: int = MAX_SESSIONS,
        max_history_turns: int = MAX_HISTORY_TURNS,
        ttl_seconds: int = SESSION_TTL_SECONDS,
    ) -> None:
        self._max_sessions = max_sessions
        self._max_history_turns = max_history_turns
        self._ttl_seconds = ttl_seconds
        self._sessions: OrderedDict[str, _SessionRecord] = OrderedDict()
        self._lock = threading.Lock()

    def _prune_expired_locked(self, now: float) -> None:
        expired = [
            sid
            for sid, rec in self._sessions.items()
            if (now - rec.updated_at) > self._ttl_seconds
        ]
        for sid in expired:
            del self._sessions[sid]

    def get_history(self, session_id: str) -> list[ChatTurn]:
        """Return bounded conversation history for session_id, or [] if missing/expired."""
        now = time.monotonic()
        with self._lock:
            self._prune_expired_locked(now)
            rec = self._sessions.get(session_id)
            if rec is None:
                return []
            rec.updated_at = now
            self._sessions.move_to_end(session_id)
            return list(rec.turns)

    def append_exchange(self, session_id: str, student_msg: str, companion_reply: str) -> None:
        """Append one student+companion exchange and enforce session/turn bounds."""
        now = time.monotonic()
        with self._lock:
            self._prune_expired_locked(now)
            rec = self._sessions.get(session_id)
            if rec is None:
                while len(self._sessions) >= self._max_sessions:
                    self._sessions.popitem(last=False)
                rec = _SessionRecord(updated_at=now)
                self._sessions[session_id] = rec
            else:
                rec.updated_at = now
                self._sessions.move_to_end(session_id)

            rec.turns.append(ChatTurn(role="student", content=student_msg))
            rec.turns.append(ChatTurn(role="companion", content=companion_reply))
            if len(rec.turns) > self._max_history_turns:
                rec.turns = rec.turns[-self._max_history_turns :]

    def delete(self, session_id: str) -> bool:
        """Delete a session from memory. Returns True if it existed."""
        with self._lock:
            return self._sessions.pop(session_id, None) is not None

    def clear(self) -> None:
        """Clear all stored sessions (intended for tests)."""
        with self._lock:
            self._sessions.clear()


session_store = InMemorySessionStore()


def _load_gemini_config() -> tuple[str | None, str]:
    load_dotenv(BASE_DIR / ".env")
    api_key = os.getenv("GEMINI_API_KEY")
    model_name = os.getenv("GEMINI_MODEL", DEFAULT_GEMINI_MODEL).strip() or DEFAULT_GEMINI_MODEL
    cleaned_key = api_key.strip() if isinstance(api_key, str) else None
    if cleaned_key == "your_gemini_api_key":
        cleaned_key = None
    return (cleaned_key or None), model_name


def get_gemini_client() -> tuple[genai.Client, str, str | None]:
    """Lazily initialize the Gemini client from environment config without exposing credentials."""
    api_key, model_name = _load_gemini_config()
    if not api_key:
        raise CompanionServiceError("Wellbeing companion is not configured.")
    return genai.Client(api_key=api_key), model_name, api_key


def _call_gemini(
    prompt: str,
    *,
    client: Any | None = None,
) -> tuple[CompanionModelOutput, str | None]:
    if client is not None:
        active_client = client
        _, model_name = _load_gemini_config()
        api_key = None
    else:
        active_client, model_name, api_key = get_gemini_client()

    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=CompanionModelOutput,
        temperature=0.4,
        http_options=types.HttpOptions(timeout=GEMINI_TIMEOUT_MS),
    )

    last_error: Exception | None = None
    for _attempt in range(1 + MAX_RETRIES):
        try:
            response = active_client.models.generate_content(
                model=model_name,
                contents=prompt,
                config=config,
            )
            raw_text = getattr(response, "text", None)
            if not raw_text or not isinstance(raw_text, str):
                raise CompanionServiceError("Empty response from AI model.")
            return CompanionModelOutput.model_validate_json(raw_text), api_key
        except (ValidationError, ValueError, TimeoutError, CompanionServiceError, Exception) as exc:
            last_error = exc

    raise CompanionServiceError("Wellbeing companion is temporarily unavailable.") from last_error


def generate_companion_reply(
    request: CompanionChatRequest,
    *,
    store: InMemorySessionStore = session_store,
    client: Any | None = None,
) -> CompanionChatResponse:
    """Process a companion chat turn with deterministic pre-LLM safety and multi-turn memory."""
    session_id = request.session_id or secrets.token_urlsafe(18)
    safety = evaluate_pre_generation_safety(request.message)

    # Urgent safety or secret-extraction probe stops before ordinary Gemini coaching.
    if safety.override_reply is not None:
        return CompanionChatResponse(
            session_id=session_id,
            reply=safety.override_reply,
            handoff_recommended=safety.handoff_recommended,
            handoff_type=safety.handoff_type,
            handoff_reason=safety.handoff_reason,
            is_urgent=safety.is_urgent,
        )

    history = store.get_history(session_id)
    prompt = build_companion_prompt(history, request.message)
    model_output, api_key = _call_gemini(prompt, client=client)

    reply = sanitize_reply_no_secrets(model_output.reply, api_key)
    store.append_exchange(session_id, request.message, reply)

    handoff_recommended = safety.handoff_recommended or model_output.suggest_handoff
    handoff_type = safety.handoff_type or (
        "counsellor_support" if model_output.suggest_handoff else None
    )
    handoff_reason = safety.handoff_reason or (
        model_output.handoff_reason if model_output.suggest_handoff else None
    )

    return CompanionChatResponse(
        session_id=session_id,
        reply=reply,
        handoff_recommended=handoff_recommended,
        handoff_type=handoff_type,
        handoff_reason=handoff_reason,
        is_urgent=False,
    )


def delete_companion_session(
    session_id: str,
    *,
    store: InMemorySessionStore = session_store,
) -> bool:
    """Clear an in-memory companion session."""
    return store.delete(session_id)
