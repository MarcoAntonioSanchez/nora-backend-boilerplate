-- Creates the users table: the project accounts that can sign in.
-- This migration is safe to execute multiple times.

CREATE TABLE IF NOT EXISTS users (
    id INTEGER GENERATED ALWAYS AS IDENTITY,
    username VARCHAR(100) NOT NULL,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL DEFAULT 'user',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT pk_users
        PRIMARY KEY (id),

    CONSTRAINT uq_users_username
        UNIQUE (username),

    CONSTRAINT ck_users_username_lowercase
        CHECK (username = lower(username)),

    -- Keep in sync with src/modules/users/users.roles.js.
    CONSTRAINT ck_users_role
        CHECK (role IN ('admin', 'user'))
);

-- PostgreSQL comparisons are case-sensitive: the index prevents registering
-- the same email twice with different letter case.
CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email_lower
    ON users (lower(email));
