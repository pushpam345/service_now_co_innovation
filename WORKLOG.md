# Work Log – Student 2 (Abdul Wasay — Backend, Database & Authentication)

**Branch:** `feature/backend-auth-database` (branched off `dev`)

## Completed
- Built the FastAPI modular backend architecture matching `UniCare_AI_Five_Member_Task_Division.md` (`backend/app/main.py`, `core/`, `database/`, `models/`, `schemas/`, `api/v1/`, `services/`, `migrations/`, `tests/`) while keeping `backend/main.py` working for existing scripts.
- Implemented SQLAlchemy 2.0 ORM models (`User`, `Department`, `SLAPolicy`, `Ticket`, `AIPrediction`, `TicketUpdate`, `Notification`, `Feedback`) + `database/base.py`, `database/session.py`, and PostgreSQL/Supabase migration SQL (`app/migrations/001_initial_postgres_schema.sql`).
- Configured `DATABASE_URL` in `.env.example` to accept any **Supabase / Neon / PostgreSQL** URI (`postgresql://...`), with automatic zero-config SQLite fallback (`unicare_demo.db`) when running locally without keys.
- Implemented `bcrypt` password hashing, `HS256` JWT authentication (`POST /api/auth/login`, `POST /api/auth/register`), and RBAC permissions (`core/dependencies.py`, `core/permissions.py`) across `STUDENT`, `STAFF`, and `ADMIN`.
- Implemented `POST /api/ai/analyze` matching `frontend/src/services/aiService.js`, combining pre-LLM safety escalation, Gemini structured extraction, and deterministic keyword fallback (`backend/fallback.py` + `backend/safety.py`).
- Preserved Pushpam's original Compass endpoints (`POST /api/triage`, `/api/services`, `/api/referrals`).
- Added unit + live HTTP tests (`backend/test_api.py` and `backend/app/tests/test_auth_tickets.py`) and updated `docs/architecture.md` + `docs/database-schema.md`.

## Files changed
- `backend/main.py`, `backend/app/main.py`
- `backend/requirements.txt`, `backend/.env.example`
- `backend/classifier.py`, `backend/router.py`, `backend/safety.py`, `backend/fallback.py`, `backend/referrals.py`
- `backend/app/core/` (`config.py`, `security.py`, `dependencies.py`, `permissions.py`)
- `backend/app/database/` (`base.py`, `session.py`, `connection.py`)
- `backend/app/models/` (`entities.py`)
- `backend/app/schemas/` (`auth.py`, `tickets.py`, `ai.py`)
- `backend/app/services/` (`ai_service.py`, `ticket_service.py`)
- `backend/app/api/v1/` (`auth.py`, `users.py`, `departments.py`, `tickets.py`, `ai.py`, `notifications.py`, `analytics.py`)
- `backend/app/migrations/001_initial_postgres_schema.sql`
- `backend/app/tests/test_auth_tickets.py`, `backend/test_api.py`
- `docs/architecture.md`, `docs/database-schema.md`, `WORKLOG.md`

## APIs implemented or consumed
- `GET /health` & `GET /api/health`
- `POST /api/auth/login`, `POST /api/auth/register`
- `GET /api/users/me`, `PATCH /api/users/me`, `GET /api/users` (Admin)
- `GET /api/departments`, `POST /api/departments` (Admin), `PATCH /api/departments/{department_id}` (Admin)
- `POST /api/ai/analyze` (authenticated — matches `frontend/src/services/aiService.js`)
- `POST /api/tickets`, `GET /api/tickets/my`, `GET /api/tickets`, `GET /api/tickets/{ticket_id}`
- `PATCH /api/tickets/{ticket_id}/assign`, `POST /api/tickets/{ticket_id}/updates`, `POST /api/tickets/{ticket_id}/feedback`
- `GET /api/notifications/my`, `PATCH /api/notifications/{notification_id}/read`
- `GET /api/analytics/summary`
- Legacy/Compass endpoints kept active: `POST /api/triage`, `GET /api/services`, `GET /api/safety-resources`, `POST /api/referrals`, `GET /api/referrals`, `GET /api/referrals/{id}`, `PATCH /api/demo/referrals/{id}/status`

## Current blockers
- Ready to connect to a live **Supabase / PostgreSQL** `DATABASE_URL` and `GEMINI_API_KEY` in `backend/.env` once keys are added; runs locally via SQLAlchemy + SQLite out of the box in the meantime.

## Remaining tasks
- Merge PR into `dev`, paste `DATABASE_URL` (Supabase/Postgres) + `GEMINI_API_KEY` into `.env` during deployment/integration, and test end-to-end with `frontend/` (`VITE_USE_MOCK_API=false`).

## Next planned work
- Coordinate with Rutvik (Student 5) to verify `frontend/` ↔ `backend/` integration across Student, Staff, and Admin portals.
