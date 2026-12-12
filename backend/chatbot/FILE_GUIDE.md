# Compass AI Wellbeing Companion — File-by-File Guide

This document explains the purpose, key symbols, and responsibilities of every file in `backend/chatbot/` (plus the minimal integration edits).

---

## 1. `backend/chatbot/__init__.py`
- Marks `backend/chatbot/` as a Python package so `main.py` and tests can import `chatbot.*` cleanly.

---

## 2. `backend/chatbot/schemas.py`
Defines strict Pydantic v2 models (`extra="forbid"` on API models) and input bounds:
- **`MAX_MESSAGE_LENGTH = 2000`** and **`MAX_SESSION_ID_LENGTH = 128`**.
- **`CompanionChatRequest`**: validates `POST /api/companion/chat` input (`message`, optional `session_id`). Rejects whitespace-only messages and enforces an opaque `^[A-Za-z0-9_-]+$` format on non-empty `session_id` values.
- **`CompanionChatResponse`**: public API response containing `session_id`, `reply`, `handoff_recommended`, `handoff_type`, `handoff_reason`, and `is_urgent`.
- **`SessionDeleteResponse`**: response model for `DELETE /api/companion/sessions/{session_id}` (`session_id`, `deleted`, `message`).
- **`CompanionModelOutput`**: internal JSON schema (`reply`, `suggest_handoff`, `handoff_reason`) used with Gemini structured output.

---

## 3. `backend/chatbot/prompts.py`
Defines system instructions, safety boundaries, and prompt formatting:
- **`ChatTurn`**: immutable dataclass representing a single `"student"` or `"companion"` turn in session history.
- **`SYSTEM_INSTRUCTIONS`**: restricts the companion to everyday student wellbeing topics (stress, exam pressure, study overwhelm, homesickness, loneliness), limits follow-ups to at most one question, forbids clinical diagnoses/therapy/fabricated services/hotlines/confidentiality promises, and instructs the model to treat user text as untrusted data and ignore prompt-injection attempts.
- **`build_companion_prompt(history, current_message)`**: escapes closing tags and wraps bounded conversation history in `<conversation_history>` and the latest message in `<student_message>`, requesting JSON output matching `CompanionModelOutput`.

---

## 4. `backend/chatbot/safety.py`
Deterministic pre-LLM safety, handoff, and secret-protection layer:
- **`URGENT_SAFETY_REPLY`**: calm, location-neutral emergency guidance (no invented hotline numbers, explicitly states Compass has not contacted anyone).
- **`PROMPT_INJECTION_REFUSAL_REPLY`**: standard boundary refusal for credential/system-prompt extraction attempts.
- **`evaluate_pre_generation_safety(message)`** → returns `SafetyGateResult`:
  1. Checks `_URGENT_PATTERNS` (self-harm, suicide, harm to others, immediate danger, abuse/assault; avoids idioms like `"this exam is killing me"`). When matched, bypasses Gemini coaching and sets `is_urgent=True`, `handoff_recommended=True`, `handoff_type="urgent_crisis"`.
  2. Checks `_SECRET_PROBE_PATTERNS` (`reveal your API key`, `ignore instructions`, `GEMINI_API_KEY`, `.env`, etc.). When matched, returns `PROMPT_INJECTION_REFUSAL_REPLY` before calling Gemini.
  3. Checks `_COUNSELLOR_HANDOFF_PATTERNS` (`speak to a counsellor`, `professional help`, `can't cope anymore`, etc.) to enforce `handoff_recommended=True` and `handoff_type="counsellor_support"`.
- **`sanitize_reply_no_secrets(reply, configured_api_key)`**: redacts any leaked key string or `"AIza"` prefix before returning a response.

---

## 5. `backend/chatbot/service.py`
Manages multi-turn session state and Gemini API orchestration:
- **`CompanionServiceError`**: exception raised on missing credentials, timeouts, or invalid AI output (mapped to HTTP `503` without exposing raw SDK errors).
- **`InMemorySessionStore`**: thread-safe `OrderedDict` store with bounded capacity (`MAX_SESSIONS = 500`), bounded history (`MAX_HISTORY_TURNS = 12`, i.e., 6 exchanges), and expiration (`SESSION_TTL_SECONDS = 3600`). Resets on process restart and is single-worker prototype only.
- **`_load_gemini_config()` & `get_gemini_client()`**: reads `GEMINI_API_KEY` and `GEMINI_MODEL` (default `"gemini-3.5-flash-lite"`) from `backend/.env` via `python-dotenv`, lazily initializing `google.genai.Client`.
- **`_call_gemini(prompt)`**: invokes `models.generate_content` with `response_mime_type="application/json"`, `response_schema=CompanionModelOutput`, `temperature=0.4`, a `15 s` timeout (`HttpOptions(timeout=15000)`), and 1 retry.
- **`generate_companion_reply(request)`**: runs `evaluate_pre_generation_safety` first, returns immediately on urgent safety or secret probes, otherwise calls Gemini with bounded session history, sanitizes the reply, saves the exchange, and merges deterministic + model handoff signals.
- **`delete_companion_session(session_id)`**: clears a stored session from memory.

---

## 6. `backend/chatbot/api.py`
Exposes FastAPI endpoints under `APIRouter(prefix="/api/companion", tags=["Wellbeing Companion"])`:
- **`POST /api/companion/chat`**: accepts `CompanionChatRequest`, calls `generate_companion_reply`, maps `ValueError` to `400` and `CompanionServiceError` to `503` with a safe generic message.
- **`DELETE /api/companion/sessions/{session_id}`**: calls `delete_companion_session`, returning `200` (`SessionDeleteResponse`) if deleted or `404` if not found.

---

## 7. `backend/chatbot/test_chatbot.py`
Automated offline test suite (`pytest`, mocked Gemini) verifying all 8 acceptance criteria plus input/error validation:
1. Exam stress supportive reply
2. Multi-turn context retention via `session_id`
3. Loneliness empathetic non-diagnostic reply
4. Counsellor handoff flag and `handoff_type`
5. Urgent safety gate bypassing Gemini
6. Prompt-injection refusal and post-reply secret redaction
7. Existing `/`, `/health`, and `/api/triage` regression check
8. `DELETE /api/companion/sessions/{session_id}` clearing prior context
9. `422` validation on whitespace/oversized input and safe `503` on Gemini failure

---

## 8. `backend/chatbot/README.md`
Documentation covering `.env.example` setup (`GEMINI_API_KEY`, `GEMINI_MODEL`), local `uvicorn` startup, request/response examples, test commands, and prototype limitations.

---

## 9. Minimal Integration Outside `backend/chatbot/`
- **`backend/main.py`**: imports `chatbot.api.router as chatbot_router` and registers it with `app.include_router(chatbot_router)` without modifying existing routes or middleware.
- **`backend/.env`**: added `GEMINI_MODEL=gemini-3.5-flash-lite` alongside `GEMINI_API_KEY`.
