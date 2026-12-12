# Branch Summary — `feat/safety-fallback-referrals` (Abdul Wasay)

## What Was Built
1. **Safety Gateway (`backend/safety.py`):** Checks student messages *before* AI classification for explicit immediate-danger phrases and returns urgent human-help contacts (`GET /api/safety-resources` + bypass inside `POST /api/triage`).
2. **Rule-Based AI Fallback (`backend/fallback.py` + `backend/classifier.py`):**
   - Uses `departments.json` `keywords` + common student phrases whenever Gemini is unavailable, unconfigured, or fails validation.
   - Lazy-loads Gemini client (no crash if `GEMINI_API_KEY` isn't set) and defaults model to `gemini-2.5-flash-lite` (configurable via `GEMINI_MODEL`).
   - Generates an editable `draft_summary` for the referral flow.
3. **Two-Clock Wait Labels (`backend/router.py`):** Labels simulated wait times (`Demo: today` vs `Demo: 21 day(s)`) and preserves interim wellbeing support alongside specialist counselling.
4. **Referral & Tracking APIs (`backend/referrals.py` + `backend/main.py`):**
   - `GET /api/services` — returns all 12 demo departments.
   - `POST /api/referrals` — requires explicit `consent: true` and stores only student-approved summary/fields in SQLite (`compass_demo.db`).
   - `GET /api/referrals` & `GET /api/referrals/{id}` — student tracking & lightweight Staff Demo Inbox.
   - `PATCH /api/demo/referrals/{id}/status` — simulated status updates (`Submitted → Acknowledged → Appointment pending → Completed`).
5. **Tests & Dependencies (`backend/test_api.py`, `backend/requirements.txt`):** End-to-end `TestClient` suite covering safety bypass, multi-concern fallback, clarification, consent enforcement, and referral tracking.
