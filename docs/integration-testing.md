# UniCare AI — Integration Testing Guide

**Primary Owner:** Student 5 (Workflow, Routing, Assignment & Integration)

This document describes the automated integration test suites, covered edge cases, and manual end-to-end verification steps across the Student, Staff, and Admin portals.

---

## 1. Automated Test Suites

### Backend Integration & Unit Tests (`backend/app/tests/`)

| Suite | Coverage |
|---|---|
| `backend/app/tests/test_routing.py` | Dynamic DB department ID resolution, category/display aliases, unknown/missing recommendation fallback to `student_support`, inactive department fallback to `student_support` / `unassigned`, strict mode validation |
| `backend/app/tests/test_assignment.py` | Database open-ticket workload calculation, lowest-workload active staff auto-assignment, inactive staff exclusion, unassigned queue when no eligible staff exist, manual/reassignment/unassign history (`ticket_assignments`), department permission enforcement |
| `backend/app/tests/test_workflow.py` | Full end-to-end HTTP workflow (`TestClient`): student registration, empty state, `/api/ai/analyze` non-persistence check, atomic multi-concern `/api/tickets/batch` with `submission_group_id`, idempotency deduplication, DB transaction rollback on error, role-based lifecycle transitions (`OPEN -> ASSIGNED -> IN_PROGRESS -> WAITING_FOR_STUDENT -> RESOLVED -> REOPENED -> RESOLVED`), internal staff note isolation, student reply/feedback, notifications + ownership + `read-all`, SLA policy updates, DB-derived analytics (`None` when empty), expired/invalid JWT (`401`), unauthorized role access (`403`), AI failure (`503`) |
| `backend/app/tests/test_auth_tickets.py` & `backend/test_api.py` | Student 2 auth, RBAC ownership, Compass legacy endpoints, and live Uvicorn HTTP smoke test |

### Running Backend Tests

```powershell
cd "c:\Service now\service_now_co_innovation"
backend\.venv\Scripts\pytest backend\app\tests -v
backend\.venv\Scripts\python backend\test_api.py
```

### Running Frontend Build & Lint

```powershell
npm --prefix frontend run build
npm --prefix frontend run lint
```

---

## 2. End-to-End Manual Verification Checklist (Live API Mode)

Ensure `frontend/.env` (or `frontend/.env.example`) has `VITE_USE_MOCK_API=false` and `VITE_API_URL=http://localhost:8000`.

1. **Start Backend:**
   ```powershell
   cd backend
   .venv\Scripts\uvicorn main:app --reload --port 8000
   ```
2. **Start Frontend:**
   ```powershell
   cd frontend
   npm run dev
   ```
3. **Student Flow (`/login`):**
   - Sign in as a registered student (or `student@unicare.edu` / `Student@123`).
   - Submit: `"I have not received my scholarship and my exam registration is blocked."`
   - Verify `/app/analysis` displays 2 concerns without creating tickets yet.
   - Confirm submission → verify 2 persisted tickets with unique `UNI-...` IDs, same `submission_group_id`, `finance` auto-assigned, `academic_affairs` in unassigned queue, and notifications persisted in `/app/notifications`.
4. **Staff Flow (`/staff/login`):**
   - Sign in as `staff@unicare.edu` / `Staff@123`.
   - Open the finance ticket, verify AI summary & evidence, post an internal note (verify student does not see it), request info (`WAITING_FOR_STUDENT`), then verify student can reply on `/app/tickets/{id}` and staff can resolve (`RESOLVED`).
5. **Admin Flow (`/admin/login`):**
   - Sign in as `admin@unicare.edu` / `Admin@123`.
   - Verify `/admin/dashboard` and `/admin/analytics` display database-derived counts, average resolution time, overdue count, and SLA policies.
   - Verify `/admin/users` lists real users and allows role/department/active updates.
   - Verify `/admin/departments` lists real departments and allows creation and active/inactive toggling.
   - Verify `/admin/tickets/{id}` supports assigning/reassigning staff and re-routing departments.
