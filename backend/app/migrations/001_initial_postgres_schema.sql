-- Initial PostgreSQL / Supabase Migration for UniCare AI
-- Run this in Supabase SQL Editor or let SQLAlchemy create_all() initialize tables automatically.

CREATE TABLE IF NOT EXISTS users (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(254) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('STUDENT', 'STAFF', 'ADMIN')),
    student_id VARCHAR(64),
    programme VARCHAR(120),
    year VARCHAR(40),
    department VARCHAR(120),
    department_key VARCHAR(80),
    staff_title VARCHAR(120),
    phone VARCHAR(40) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS departments (
    id SERIAL PRIMARY KEY,
    key VARCHAR(80) UNIQUE NOT NULL,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(80) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    wait_days INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS sla_policies (
    priority VARCHAR(20) PRIMARY KEY,
    response_hours INTEGER NOT NULL,
    resolution_hours INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS tickets (
    id VARCHAR(64) PRIMARY KEY,
    ticket_id VARCHAR(64) UNIQUE NOT NULL,
    submission_group_id VARCHAR(64),
    student_user_id VARCHAR(64) NOT NULL REFERENCES users(id),
    title VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    description TEXT NOT NULL,
    category VARCHAR(80) NOT NULL,
    subcategory VARCHAR(80),
    priority VARCHAR(20) NOT NULL,
    status VARCHAR(40) NOT NULL,
    department VARCHAR(120) NOT NULL,
    department_key VARCHAR(80) NOT NULL,
    assigned_staff_id VARCHAR(64),
    assigned_staff VARCHAR(120),
    resolution TEXT,
    sla_due_at VARCHAR(64),
    created_at VARCHAR(64) NOT NULL,
    updated_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_predictions (
    id VARCHAR(64) PRIMARY KEY,
    ticket_id VARCHAR(64) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    category VARCHAR(80) NOT NULL,
    subcategory VARCHAR(80),
    priority_recommendation VARCHAR(20) NOT NULL,
    confidence DOUBLE PRECISION,
    recommended_department_key VARCHAR(80) NOT NULL,
    evidence_json TEXT NOT NULL,
    requires_human_review BOOLEAN NOT NULL DEFAULT FALSE,
    analysis_mode VARCHAR(32) NOT NULL DEFAULT 'llm',
    created_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS ticket_updates (
    id VARCHAR(64) PRIMARY KEY,
    ticket_id VARCHAR(64) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    message TEXT NOT NULL,
    actor VARCHAR(120) NOT NULL,
    old_status VARCHAR(40),
    new_status VARCHAR(40),
    kind VARCHAR(32) NOT NULL DEFAULT 'update',
    created_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
    id VARCHAR(64) PRIMARY KEY,
    user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    ticket_id VARCHAR(64),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    type VARCHAR(32) NOT NULL DEFAULT 'update',
    created_at VARCHAR(64) NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
    id VARCHAR(64) PRIMARY KEY,
    ticket_id VARCHAR(64) NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
    student_user_id VARCHAR(64) NOT NULL,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT NOT NULL DEFAULT '',
    created_at VARCHAR(64) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tickets_student_user_id ON tickets(student_user_id);
CREATE INDEX IF NOT EXISTS idx_tickets_department_key ON tickets(department_key);
CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
