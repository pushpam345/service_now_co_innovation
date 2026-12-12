-- Workflow Integration Migration (Student 5 + Student 2 coordination)
-- Safely extends existing tables without dropping or recreating data.

ALTER TABLE sla_policies
    ADD COLUMN IF NOT EXISTS policy_source VARCHAR(32) NOT NULL DEFAULT 'demonstration_default';

ALTER TABLE tickets
    ADD COLUMN IF NOT EXISTS idempotency_key VARCHAR(128),
    ADD COLUMN IF NOT EXISTS department_id INTEGER REFERENCES departments(id),
    ADD COLUMN IF NOT EXISTS requires_human_review BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS response_due_at VARCHAR(64),
    ADD COLUMN IF NOT EXISTS resolved_at VARCHAR(64);

ALTER TABLE ticket_updates
    ADD COLUMN IF NOT EXISTS actor_id VARCHAR(64),
    ADD COLUMN IF NOT EXISTS actor_role VARCHAR(20),
    ADD COLUMN IF NOT EXISTS is_internal BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE notifications
    ADD COLUMN IF NOT EXISTS event_key VARCHAR(160);

CREATE TABLE IF NOT EXISTS ticket_assignments (
    id VARCHAR(64) PRIMARY KEY,
    ticket_id VARCHAR(64) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    department_key VARCHAR(80) NOT NULL,
    previous_staff_id VARCHAR(64),
    previous_staff_name VARCHAR(120),
    assigned_staff_id VARCHAR(64),
    assigned_staff_name VARCHAR(120),
    assigned_by_id VARCHAR(64) NOT NULL,
    assigned_by_name VARCHAR(120) NOT NULL,
    assigned_by_role VARCHAR(20) NOT NULL,
    assignment_mode VARCHAR(32) NOT NULL DEFAULT 'auto',
    reason TEXT NOT NULL DEFAULT '',
    created_at VARCHAR(64) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tickets_submission_group_id ON tickets(submission_group_id);
CREATE INDEX IF NOT EXISTS idx_tickets_idempotency_key ON tickets(idempotency_key);
CREATE INDEX IF NOT EXISTS idx_tickets_department_id ON tickets(department_id);
CREATE INDEX IF NOT EXISTS idx_tickets_assigned_staff_id ON tickets(assigned_staff_id);
CREATE INDEX IF NOT EXISTS idx_ticket_assignments_ticket_id ON ticket_assignments(ticket_id);
CREATE INDEX IF NOT EXISTS idx_notifications_event_key ON notifications(event_key);
