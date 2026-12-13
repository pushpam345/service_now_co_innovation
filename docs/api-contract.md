# CampusFlow — API Contract

**Primary Owner:** Student 5 (Workflow, Routing, Assignment & Integration)
**Reviewers:** Student 1 (AI Module), Student 2 (Backend Foundation & Auth), Students 3 & 4 (Frontend)

All REST endpoints are served by the FastAPI application (`backend/main.py`) under `/api`.
All timestamps are UTC ISO-8601 strings. Protected routes require `Authorization: Bearer <JWT>`.

---

## 1. Shared Domain Values

### Concern Categories
- `academic`
- `financial`
- `wellbeing`
- `housing`
- `physical health`
- `accessibility`
- `grievance`
- `career`
- `international student support`
- `peer support`
- `general`

### Department Keys (`departments.key`)
Database IDs (`departments.id`) are resolved dynamically by `routing_service.py` from active rows in the `departments` table—never hardcoded.

| Key | Department Name | Category |
|---|---|---|
| `academic_affairs` | Academic Affairs | Academic |
| `finance` | Finance Office | Financial |
| `student_wellbeing` | Student Wellbeing | Wellbeing |
| `student_welfare` | Student Welfare | Housing and peer support |
| `health_services` | Health Services | Physical health |
| `accessibility_services` | Accessibility Services | Accessibility |
| `student_grievance_cell` | Student Grievance Cell | Grievance |
| `career_services` | Career Services | Career |
| `international_relations` | International Relations | International student support |
| `student_support` | Student Support | General (Safe Fallback Queue) |

### Ticket Statuses
`OPEN`, `ASSIGNED`, `IN_PROGRESS`, `WAITING_FOR_STUDENT`, `RESOLVED`, `CLOSED`, `REOPENED`

### Priorities
`LOW`, `MEDIUM`, `HIGH`, `URGENT`

> **Policy Authority:** AI `priority_recommendation` and `recommended_department_key` are advisory recommendations only. Backend routing validates active departments (with fallback to `student_support` / `unassigned` + `requires_human_review = true`), and authorized staff/admin decisions override AI recommendations.

---

## 2. Error Format & Status Codes

Errors follow FastAPI's JSON shape:
```json
{
  "detail": "Human-readable explanation of the error."
}
```
- `400 Bad Request`: Validation error, invalid status transition, inactive/unknown strict department, or invalid SLA/feedback state.
- `401 Unauthorized`: Missing, malformed, or expired JWT token; invalid credentials.
- `403 Forbidden`: Authenticated user lacks role or department/resource ownership permission.
- `404 Not Found`: Ticket, notification, user, or department does not exist.
- `503 Service Unavailable`: Upstream AI provider failure when no fallback result can be produced.

---

## 3. Authentication & Users

### `POST /api/auth/login`
Public. Validates email + bcrypt password hash and returns JWT (`HS256`).
- **Request:** `{ "email": "student@unicare.edu", "password": "..." }`
- **Response (`200`):** `{ "access_token": "<jwt>", "token_type": "bearer", "user": { ... } }`

### `POST /api/auth/register`
Public. Creates a `STUDENT` user and returns JWT.
- **Request:** `{ "name": "...", "email": "...", "password": "min 8 chars", "studentId": "...", "programme": "...", "year": "..." }`
- **Response (`201`):** `{ "access_token": "<jwt>", "token_type": "bearer", "user": { ... } }`

### `GET /api/auth/me` & `GET /api/users/me`
Authenticated (any active user). Used for session restoration.
- **Response (`200`):** `{ "user": { "id", "name", "email", "role", "studentId", "programme", "year", "department", "department_key", "staffTitle", "phone", "is_active" } }`

### `PATCH /api/users/me`
Authenticated. Updates caller's own `name`, `phone`, `programme`, `year`, `department`.

### `GET /api/users` *(Admin only)*
Optional query params: `?role=STAFF&department_key=finance`.
Returns `{ "users": [ ... ] }` including real database `open_tickets` count per staff member.

### `POST /api/users/staff` *(Admin only)*
Registers a new `STAFF` or `ADMIN` user with bcrypt password hashing, email uniqueness validation, and active department validation (`department_key` required for `STAFF`).
- **Request:** `{ "name": "...", "email": "...", "password": "min 8 chars", "phone": "...", "department_key": "finance", "staff_title": "Student Support Officer", "role": "STAFF" }`
- **Response (`201`):** `{ "user": { ... } }`

### `PATCH /api/users/{user_id}` *(Admin only)*
Updates `role`, `department_key` (validated against active departments), `is_active`, or `staff_title`.

---

## 4. AI Analysis (Does NOT Create Tickets)

### `POST /api/ai/analyze`
Authenticated (any role). Runs pre-LLM safety gateway + Gemini structured analysis + deterministic rule fallback. **Never persists tickets.**
- **Request:** `{ "message": "I have not received my scholarship and my exam registration is blocked." }` (`1..2000` chars)
- **Response (`200`):**
```json
{
  "requires_clarification": false,
  "clarification_question": null,
  "summary": "Student reports a scholarship delay and an exam registration issue.",
  "urgent_help_required": false,
  "emergency_resources": null,
  "analysis_mode": "llm",
  "concerns": [
    {
      "category": "financial",
      "subcategory": "financial_assistance",
      "priority_recommendation": "HIGH",
      "confidence": 0.88,
      "recommended_department_key": "finance",
      "evidence": ["not received my scholarship"],
      "requires_human_review": false
    }
  ]
}
```

---

## 5. Ticket Creation, Routing, Assignment & Lifecycle

### `POST /api/tickets` *(Student only)*
Creates a single confirmed ticket inside a DB transaction (routing, SLA deadlines, separate `ai_predictions` row, initial `ticket_updates` row, workload-based auto-assignment or unassigned queue, and notifications). Supports `idempotency_key` to prevent duplicate creation.

### `POST /api/tickets/batch` *(Student only)*
Creates multiple tickets from a single confirmed multi-concern submission inside **one atomic database transaction**. If any concern fails, the entire transaction rolls back.
- **Request:**
```json
{
  "submission_group_id": "grp-1700000000",
  "idempotency_key": "analysis-1700000000:c1,c2",
  "auto_assign": true,
  "concerns": [
    {
      "title": "Financial support request",
      "description": "Original student message...",
      "category": "financial",
      "subcategory": "financial_assistance",
      "priority": "HIGH",
      "department_key": "finance",
      "ai_summary": "...",
      "ai_prediction": { "...": "..." }
    }
  ]
}
```
- **Response (`201`):**
```json
{
  "submission_group_id": "grp-1700000000",
  "deduplicated": false,
  "tickets": [ { "id": "tkt-...", "ticket_id": "UNI-2026-...", "status": "ASSIGNED", "..." : "..." } ],
  "items": [ ... ]
}
```

### `GET /api/tickets/my` *(Student only)*
Returns `{ "tickets": [...], "items": [...] }` owned by the authenticated student. Internal staff-only updates (`is_internal = true`) and internal `assignment_history` are stripped.

### `GET /api/tickets` *(Staff / Admin)*
- `STAFF`: Returns only tickets matching caller's `department_key`.
- `ADMIN`: Returns all tickets across all departments.

### `GET /api/tickets/{ticket_id}`
Accepts internal `id` or public `ticket_id`.
- `STUDENT`: Own tickets only (`403` otherwise); internal notes hidden.
- `STAFF`: Same department only (`403` otherwise).
- `ADMIN`: All tickets.

### `PATCH /api/tickets/{ticket_id}` *(Staff / Admin)*
Overrides `priority`, `category`, `subcategory`, or (Admin only) `department_key` with an optional `reason`. Preserves `ai_predictions` unchanged and records an audit `TicketUpdate`.

### `PATCH /api/tickets/{ticket_id}/assign` & `POST /api/staff/assign` *(Staff / Admin)*
Manual assignment, reassignment, or unassignment (`unassign: true`).
- **Body (optional for self-assign):** `{ "staff_id": "...", "unassign": false, "reason": "...", "allow_cross_department": false }`
- `STAFF` can only assign/unassign within their own department.
- `ADMIN` cannot assign to staff in a different department unless `allow_cross_department: true`.
- Persists `ticket_assignments`, `ticket_updates`, and notifies student, new assignee, and previous assignee.

### `GET /api/staff/assigned` & `GET /api/staff/workload` *(Staff / Admin)*
Returns assigned/queue tickets and live DB active-ticket workloads per eligible active staff member (`?department_key=...`).

### `POST /api/tickets/{ticket_id}/updates` & `PATCH /api/tickets/{ticket_id}/status`
Role-validated status transitions and timeline updates:
- **Request:** `{ "message": "...", "kind": "update|request|resolved|response|reopen|close", "status": "OPTIONAL_TARGET_STATUS", "is_internal": false }`
- **Allowed Transitions:**
  - `OPEN` → `ASSIGNED`, `IN_PROGRESS`, `WAITING_FOR_STUDENT`, `RESOLVED`, `CLOSED`
  - `ASSIGNED` → `OPEN`, `IN_PROGRESS`, `WAITING_FOR_STUDENT`, `RESOLVED`, `CLOSED`
  - `IN_PROGRESS` → `ASSIGNED`, `WAITING_FOR_STUDENT`, `RESOLVED`, `CLOSED`
  - `WAITING_FOR_STUDENT` → `OPEN`, `ASSIGNED`, `IN_PROGRESS`, `RESOLVED`, `CLOSED`
  - `RESOLVED` → `CLOSED`, `REOPENED`
  - `CLOSED` → `REOPENED`
  - `REOPENED` → `ASSIGNED`, `IN_PROGRESS`, `WAITING_FOR_STUDENT`, `RESOLVED`, `CLOSED`
- **Role Restrictions:**
  - `STUDENT` cannot mark `RESOLVED`, `ASSIGNED`, `WAITING_FOR_STUDENT`, or `is_internal: true` (`403`). Students may reply (`WAITING_FOR_STUDENT` → `IN_PROGRESS`/`OPEN`), `REOPENED` from `RESOLVED`/`CLOSED`, or `CLOSED` from `RESOLVED`.
  - `STAFF` may only update tickets in their own department (`403` otherwise).

### `POST /api/tickets/{ticket_id}/feedback` *(Student owner only)*
Requires ticket status `RESOLVED` or `CLOSED` (`400` otherwise).
- **Request:** `{ "rating": 1..5, "comment": "..." }`
- **Response (`201`):** `{ "id", "ticket_id", "rating", "comment", "created_at" }`

---

## 6. Departments

- `GET /api/departments?include_inactive=false`: Lists departments with real open ticket counts (`openTickets`).
- `POST /api/departments` *(Admin only)*: Creates a department.
- `PATCH /api/departments/{department_id}` *(Admin only)*: Updates `name`, `category`, `description`, `wait_days`, `is_active`.

---

## 7. Notifications

- `GET /api/notifications/my` & `GET /api/notifications`: Returns caller's persisted notifications + `unread_count`.
- `PATCH /api/notifications/{notification_id}/read`: Marks single notification read (`403` if owned by another user, `404` if missing).
- `PATCH /api/notifications/read-all`: Marks all caller's unread notifications as read.

---

## 8. Analytics & SLA Policies *(Staff / Admin)*

### `GET /api/analytics/summary` & `GET /api/analytics/overview`
Database-derived metrics (scoped to department for `STAFF`, global for `ADMIN`):
- `total_tickets`, `open_tickets`, `pending_tickets`, `resolved_tickets`, `unassigned_tickets`, `overdue_tickets`, `overdue_ticket_ids`
- `average_resolution_hours` (`null` when no resolved tickets exist—never fabricated)
- `by_status`, `by_priority`, `by_department`, `trends` (6-month monthly counts), `recurring_categories`
- `feedback_summary` (`count`, `average_rating` or `null`)
- `sla_policies`, `sla_notice`, `data_source: "database"`

### `GET /api/analytics/sla-policies` *(Staff / Admin)* & `PATCH /api/analytics/sla-policies/{priority}` *(Admin only)*
Retrieves or updates configurable response/resolution SLA hours per priority. Defaults are explicitly labeled `"policy_source": "demonstration_default"`.
