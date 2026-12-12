# Work Log – Student 2 (Abdul Wasay — Backend, Database & Authentication)

**Branch:** `feature/backend-auth-database` (branched off `dev`)

## Completed
- Built the FastAPI modular backend foundation under `backend/app/` aligned with `UniCare_AI_Five_Member_Task_Division.md` and `frontend/src/services/*.js`.
- Implemented JWT authentication (`HS256`), `bcrypt` password hashing, and role-based access control (`STUDENT`, `STAFF`, `ADMIN`) with student ticket ownership & staff department scoping.
- Implemented relational SQLite persistence (`users`, `departments`, `tickets`, `ticket_updates`, `ai_predictions`, `notifications`, `feedback`, `sla_policies`) with automatic demo seeding matching the frontend demo credentials (`student@unicare.edu`, `staff@unicare.edu`, `admin@unicare.edu`).
- Implemented `POST /api/ai/analyze` matching the frontend `aiService.js` contract, combining pre-LLM safety escalation, Gemini structured extraction, and deterministic keyword fallback (`backend/fallback.py` + `backend/safety.py`).
- Preserved Pushpam's original Compass triage route (`POST /api/triage`) plus referral/service demo endpoints.
- Added automated unit + live HTTP integration tests (`backend/test_api.py`) and architecture/schema docs (`docs/architecture.md`, `docs/database-schema.md`).

## Files changed
- `backend/main.py`
- `backend/requirements.txt`
- `backend/.env.example`
- `backend/classifier.py`, `backend/router.py`, `backend/safety.py`, `backend/fallback.py`, `backend/referrals.py`
- `backend/app/core/` (`config.py`, `security.py`, `dependencies.py`)
- `backend/app/database/connection.py`
- `backend/app/schemas/` (`auth.py`, `tickets.py`, `ai.py`)
- `backend/app/services/` (`ai_service.py`, `ticket_service.py`)
- `backend/app/api/v1/` (`auth.py`, `users.py`, `departments.py`, `tickets.py`, `ai.py`, `notifications.py`, `analytics.py`)
- `backend/test_api.py`
- `docs/architecture.md`, `docs/database-schema.md`

## APIs implemented or consumed
- `GET /health` & `GET /api/health`
- `POST /api/auth/login`, `POST /api/auth/register`
- `GET /api/users/me`, `PATCH /api/users/me`, `GET /api/users` (Admin)
- `GET /api/departments`, `POST /api/departments` (Admin), `PATCH /api/departments/{department_id}` (Admin)
- `POST /api/ai/analyze` (Student/authenticated — matches `frontend/src/services/aiService.js`)
- `POST /api/tickets`, `GET /api/tickets/my`, `GET /api/tickets`, `GET /api/tickets/{ticket_id}`
- `PATCH /api/tickets/{ticket_id}/assign`, `POST /api/tickets/{ticket_id}/updates`, `POST /api/tickets/{ticket_id}/feedback`
- `GET /api/notifications/my`, `PATCH /api/notifications/{notification_id}/read`
- `GET /api/analytics/summary`
- Legacy/Compass endpoints kept active: `POST /api/triage`, `GET /api/services`, `GET /api/safety-resources`, `POST /api/referrals`, `GET /api/referrals`, `GET /api/referrals/{id}`, `PATCH /api/demo/referrals/{id}/status`

## Current blockers
- None on backend. To switch the React frontend from mock mode to live backend calls, set `VITE_USE_MOCK_API=false` in `frontend/.env` once `feature/frontend` and `feature/backend-auth-database` are merged into `dev`.

## Remaining tasks
- Merge PR into `dev` and run end-to-end verification alongside `frontend/` (`VITE_USE_MOCK_API=false`).
- Optionally point `DATABASE_URL` to a live PostgreSQL instance if team deploys outside local demo mode.

## Next planned work
- Coordinate with Rutvik (Student 5) during integration testing to verify live login, AI analysis, ticket creation, staff queue updates, and notifications end-to-end.
