-- Creates the users table.
-- This migration is safe to execute multiple times.

CREATE TABLE IF NOT EXISTS users (
    id INTEGER GENERATED ALWAYS AS IDENTITY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT pk_users
        PRIMARY KEY (id)
);

-- PostgreSQL comparisons are case-sensitive: the index prevents registering
-- the same email twice with different letter case.
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
    ON users (lower(email));
