# Work Log – Student 2 (Abdul Wasay — Backend, Database, Auth & UI Polish)

**Merged Branches:**
- `feature/backend-auth-database` (merged into `dev`)
- `feat/ui-polish` (UI polish, accessibility, safety UI connection, and live-mode status)

## Completed
- Built the FastAPI modular backend architecture matching `UniCare_AI_Five_Member_Task_Division.md` (`backend/app/main.py`, `core/`, `database/`, `models/`, `schemas/`, `api/v1/`, `services/`, `migrations/`, `tests/`) while preserving `backend/main.py`.
- Implemented SQLAlchemy 2.0 ORM models (`User`, `Department`, `SLAPolicy`, `Ticket`, `AIPrediction`, `TicketUpdate`, `Notification`, `Feedback`) + PostgreSQL/Supabase migration SQL (`001_initial_postgres_schema.sql`) and `.env.example` placeholders, with automatic SQLite local fallback (`unicare_demo.db`).
- Implemented `bcrypt` password hashing, `HS256` JWT authentication (`POST /api/auth/login`, `/register`), and RBAC permissions (`STUDENT`, `STAFF`, `ADMIN`).
- Implemented `POST /api/ai/analyze` with pre-LLM crisis safety gateway (`backend/safety.py`), Gemini extraction (`classifier.py`), and deterministic keyword fallback (`backend/fallback.py`), alongside Pushpam's `POST /api/triage`.
- Implemented ticket, department, notification, and analytics endpoints consumed by the React frontend.
- Completed final frontend polish and safety UI pass on `feat/ui-polish` (preserving Jahnavi's `motion` animations):
  - Connected backend `urgent_help_required` / `emergency_resources` payload to a dedicated **Immediate Human Support** card in `AIAnalysis.jsx` (and matching demo fallback in `aiService.js`).
  - Updated `AppShell.jsx` & `StaffAdminShell.jsx` status text to show **`Support online`** / **`System operational`** when connected to the live backend (`!USE_MOCK_API`).
  - Kept the team's original layout, colors, and `motion` animations intact while adding tactile `:active` feedback, `prefers-reduced-motion` support, WCAG text contrast tweaks, Login hero spacing so `.story-orbit` never overlaps the paragraph, form `spellCheck={false}` / `aria-live` accessibility, and removing unused `App.css` + decorative em dashes (`—`).
  - Added `frontend/src/services/companionService.js` (`sendCompanionMessage`, `deleteCompanionSession`) supporting `CompanionWidget.jsx` with `/api/companion/chat`, `/api/companion/sessions/{session_id}`, and `USE_MOCK_API` demo fallback, synced with the `CampusFlow` rebrand on `dev`.

## Files changed
- **Backend (`feature/backend-auth-database`):** `backend/main.py`, `backend/app/**`, `backend/safety.py`, `backend/fallback.py`, `backend/classifier.py`, `backend/router.py`, `backend/referrals.py`, `backend/requirements.txt`, `backend/.env.example`, `backend/test_api.py`, `docs/architecture.md`, `docs/database-schema.md`
- **Frontend polish (`feat/ui-polish`):** `frontend/src/index.css`, `frontend/src/components/layout/AppShell.jsx`, `frontend/src/components/layout/StaffAdminShell.jsx`, `frontend/src/components/common/Notice.jsx`, `frontend/src/pages/student/AIAnalysis.jsx`, `frontend/src/pages/student/StudentDashboard.jsx`, `frontend/src/pages/auth/Login.jsx`, `frontend/src/pages/auth/StaffLogin.jsx`, `frontend/src/pages/auth/Register.jsx`, `frontend/src/services/aiService.js`, `frontend/src/services/companionService.js` (and removed unused `frontend/src/App.css`)
- **Docs:** `WORKLOG.md`

## APIs implemented or consumed
- `GET /health` & `GET /api/health`
- `POST /api/auth/login`, `POST /api/auth/register`
- `GET /api/users/me`, `PATCH /api/users/me`, `GET /api/users`
- `GET /api/departments`, `POST /api/departments`, `PATCH /api/departments/{department_id}`
- `POST /api/ai/analyze` (including `urgent_help_required` + `emergency_resources`) & `POST /api/triage`
- `POST /api/companion/chat` & `DELETE /api/companion/sessions/{session_id}` (service wrapper in `companionService.js`)
- `POST /api/tickets`, `GET /api/tickets/my`, `GET /api/tickets`, `GET /api/tickets/{ticket_id}`, `PATCH /api/tickets/{ticket_id}/assign`, `POST /api/tickets/{ticket_id}/updates`, `POST /api/tickets/{ticket_id}/feedback`
- `GET /api/notifications/my`, `PATCH /api/notifications/{notification_id}/read`
- `GET /api/analytics/summary`

## Current blockers
- None. Both local FastAPI backend (`:8000`) and Vite frontend (`:5173`) build and run cleanly. Live cloud PostgreSQL (`DATABASE_URL`) and `GEMINI_API_KEY` only need to be dropped into `backend/.env` when deploying or testing with live keys.

## Remaining tasks
- Merge `feat/ui-polish` PR into `dev` and run final demo rehearsal before the pitch.

## Next planned work
- Merge `dev` into `main` once the team finishes final demo checks.
