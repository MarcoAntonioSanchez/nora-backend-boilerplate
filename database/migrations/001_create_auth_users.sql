-- Creates the authentication users table.
-- This migration is safe to execute multiple times.

CREATE TABLE IF NOT EXISTS auth_users (
    id INTEGER GENERATED ALWAYS AS IDENTITY,
    username VARCHAR(100) NOT NULL,
    display_name VARCHAR(200) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    CONSTRAINT pk_auth_users
        PRIMARY KEY (id),

    CONSTRAINT uq_auth_users_username
        UNIQUE (username),

    CONSTRAINT ck_auth_users_username_lowercase
        CHECK (username = lower(username)),

    CONSTRAINT ck_auth_users_role
        CHECK (role IN ('admin', 'patrouler'))
);
