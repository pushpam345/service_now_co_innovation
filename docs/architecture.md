# UniCare AI — Backend Architecture

**Owner:** Abdul Wasay (Student 2 — Backend, Database & Authentication)

## 1. Modular Monolith Overview

```text
React + Vite Frontend (localhost:5173)
        |  Authorization: Bearer <JWT>
        v
FastAPI Application (backend/main.py)
  |-- app/api/v1/auth.py          (Login, Register -> JWT + User)
  |-- app/api/v1/users.py         (Profile & Admin User Listing)
  |-- app/api/v1/departments.py   (Department Directory & Open Ticket Counts)
  |-- app/api/v1/ai.py            (POST /api/ai/analyze)
  |-- app/api/v1/tickets.py       (CRUD, RBAC Ownership, Assign, Timeline Updates)
  |-- app/api/v1/notifications.py (Student In-App Notifications)
  |-- app/api/v1/analytics.py     (Staff/Admin Ticket Summary)
        |
        +--> app/services/ai_service.py
        |      |-- safety.py      (Pre-LLM urgent safety gateway)
        |      |-- classifier.py  (Gemini structured extraction)
        |      `-- fallback.py    (Deterministic keyword fallback)
        |
        +--> app/services/ticket_service.py
        |      (Transactional Ticket + AIPrediction + TicketUpdate + Notification)
        |
        `--> app/database/connection.py
               (SQLite `unicare_demo.db` zero-config default; configurable via DATABASE_URL)
```

## 2. Security & Role-Based Access Control (RBAC)

- **Password hashing:** `bcrypt` via `app/core/security.py`.
- **Tokens:** Signed `HS256` JWT carrying `sub` (user ID), `role`, and `department_key`.
- **Ownership rules:**
  - `STUDENT`: Can create tickets, view only their own tickets (`GET /api/tickets/my`, `GET /api/tickets/{id}`), and update only their own profile (`PATCH /api/users/me`). Blocked (`403`) from `GET /api/tickets` and other students' records.
  - `STAFF`: Can list/view/assign/update tickets belonging to their `department_key`.
  - `ADMIN`: Can view all tickets, all users, analytics, and manage departments.

## 3. Running Locally

```powershell
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

Default seeded demo credentials (matching `frontend/src/utils/constants.js`):
- Student: `student@unicare.edu` / `Student@123`
- Staff (Finance Office): `staff@unicare.edu` / `Staff@123`
- Admin: `admin@unicare.edu` / `Admin@123`
