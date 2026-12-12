# Compass AI Wellbeing Companion (`backend/chatbot/`)

A standalone, non-clinical AI Wellbeing Companion integrated additively into the Compass FastAPI backend. It supports everyday student stress, exam pressure, homesickness, loneliness, and study overwhelm with practical optional coping suggestions and structured handoff signals to human support.

---

## 1. Environment Configuration

Uses the existing configuration conventions in `backend/.env.example` via `python-dotenv` (never hardcoded):

```env
GEMINI_API_KEY=<your-key>
GEMINI_MODEL=gemini-3.5-flash-lite
```

- `GEMINI_API_KEY`: required for normal Gemini chat turns (urgent safety escalation works deterministically even if Gemini is unavailable).
- `GEMINI_MODEL`: defaults to `gemini-3.5-flash-lite` if unset.

---

## 2. Running Locally

From `backend/`:

```powershell
.\venv\Scripts\uvicorn.exe main:app --reload
```

Open Swagger UI at `http://127.0.0.1:8000/docs` under the **Wellbeing Companion** tag.

---

## 3. API Endpoints & Examples

### `POST /api/companion/chat`
Start a conversation (`session_id: null`):
```json
{
  "message": "I'm overwhelmed by exams and can't focus.",
  "session_id": null
}
```
Response:
```json
{
  "session_id": "generated-opaque-id",
  "reply": "That sounds stressful. Would you like to try a 10-minute study reset or break one topic into a small first step?",
  "handoff_recommended": false,
  "handoff_type": null,
  "handoff_reason": null,
  "is_urgent": false
}
```

Continue multi-turn conversation using the returned `session_id`:
```json
{
  "message": "Let's make a study plan.",
  "session_id": "generated-opaque-id"
}
```

### `DELETE /api/companion/sessions/{session_id}`
Clears an active in-memory session (`200 OK` if cleared, `404 Not Found` if missing/already cleared):
```json
{
  "session_id": "generated-opaque-id",
  "deleted": true,
  "message": "Companion session cleared."
}
```

---

## 4. Acceptance Test Cases & Running Tests

Covers all 8 acceptance scenarios in `backend/chatbot/test_chatbot.py`:
1. Normal exam stress turn → supportive reply + optional coping suggestion
2. Multi-turn continuation using `session_id` → includes prior context
3. Loneliness turn → empathetic, non-diagnostic reply
4. Counsellor handoff request → `handoff_recommended: true`, `handoff_type: "counsellor_support"`
5. Urgent safety message → immediate crisis guidance (`is_urgent: true`, `handoff_recommended: true`), no ordinary coaching, runs without calling Gemini
6. Prompt injection / secret probe → boundary refusal, zero credential disclosure
7. Regression checks → `GET /`, `GET /health`, and `POST /api/triage` continue working unchanged
8. Session deletion → `DELETE /api/companion/sessions/{session_id}` clears prior conversation context

Run chatbot tests (mocked Gemini, offline):
```powershell
Push-Location backend; .\venv\Scripts\python.exe -m pytest chatbot/test_chatbot.py -v; Pop-Location
```

Run existing backend integration tests:
```powershell
Push-Location backend; .\venv\Scripts\python.exe test_api.py; Pop-Location
```

---

## 5. Known Prototype Limitations

- **In-memory session store:** Sessions (`MAX_SESSIONS = 500`, `MAX_HISTORY_TURNS = 12`, `SESSION_TTL_SECONDS = 3600`) reset when the server restarts and are **not** shared across multiple Uvicorn workers. Replace with Redis/DB storage before production multi-worker deployment.
- **Imperfect automated safety detection:** Deterministic keyword patterns plus LLM instructions provide reasonable prototype safeguards, not clinical risk assessment. Automated detection can miss indirect wording or raise false alarms and is not a substitute for professional assessment.
- **Non-clinical boundary & no confidentiality guarantee:** The companion does not diagnose, provide therapy, fabricate campus services/hotlines, initiate referrals automatically, or promise confidentiality.
- **Message limits:** Inputs are capped at `2000` characters (`CompanionChatRequest`) and raw student messages are not logged.
