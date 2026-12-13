# CampusFlow — Database Schema

**Owner:** Abdul Wasay (Student 2)  
**ORM & Engine:** SQLAlchemy 2.0 (`backend/app/models/entities.py`, `backend/app/database/session.py`) supporting **PostgreSQL (Supabase / Neon)** via `DATABASE_URL` and automatic zero-config SQLite (`backend/unicare_demo.db`) for local development.  
**PostgreSQL DDL:** `backend/app/migrations/001_initial_postgres_schema.sql`

## Tables

1. **`users`**
   - `id` (PK), `name`, `email` (UNIQUE), `password_hash`, `role` (`STUDENT` | `STAFF` | `ADMIN`), `student_id`, `programme`, `year`, `department`, `department_key`, `staff_title`, `phone`, `is_active`, `created_at`.
2. **`departments`**
   - `id` (PK), `key` (UNIQUE, e.g. `finance`, `academic_affairs`), `name`, `category`, `description`, `wait_days`, `is_active`, `created_at`.
3. **`sla_policies`**
   - `priority` (PK: `URGENT` | `HIGH` | `MEDIUM` | `LOW`), `response_hours`, `resolution_hours`.
4. **`tickets`**
   - `id` (PK), `ticket_id` (UNIQUE, e.g. `UNI-2026-0248`), `submission_group_id`, `student_user_id` (FK → `users.id`), `title`, `summary`, `description`, `category`, `subcategory`, `priority`, `status`, `department`, `department_key`, `assigned_staff_id`, `assigned_staff`, `resolution`, `sla_due_at`, `created_at`, `updated_at`.
5. **`ai_predictions`**
   - `id` (PK), `ticket_id` (FK → `tickets.id` ON DELETE CASCADE), `category`, `subcategory`, `priority_recommendation`, `confidence`, `recommended_department_key`, `evidence_json`, `requires_human_review`, `analysis_mode`, `created_at`.
6. **`ticket_updates`**
   - `id` (PK), `ticket_id` (FK → `tickets.id` ON DELETE CASCADE), `title`, `message`, `actor`, `old_status`, `new_status`, `kind`, `created_at`.
7. **`notifications`**
   - `id` (PK), `user_id` (FK → `users.id` ON DELETE CASCADE), `title`, `body`, `ticket_id`, `is_read`, `type`, `created_at`.
8. **`feedback`**
   - `id` (PK), `ticket_id` (FK → `tickets.id` ON DELETE CASCADE), `student_user_id`, `rating` (1–5), `comment`, `created_at`.
