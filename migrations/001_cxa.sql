-- CXA prototype v1: separate tables; no legacy calls/tasks or member data is rewritten.
-- The adapter applies this schema idempotently under pg_advisory_xact_lock(88742026).
-- Typed entity payloads live in JSONB; this keeps local-file and PostgreSQL semantics identical.
BEGIN;
SELECT pg_advisory_xact_lock(88742026);
CREATE TABLE IF NOT EXISTS cxa_agent_actions (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_members (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_feedback (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_knowledge (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_problems (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_recommendations (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_surveys (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_integration_events (id TEXT PRIMARY KEY, payload JSONB NOT NULL);
CREATE TABLE IF NOT EXISTS cxa_meta (id INTEGER PRIMARY KEY, version INTEGER NOT NULL);
-- No meta row is inserted here: the adapter writes version 1 after first-use initialization.
COMMIT;
