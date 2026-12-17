-- Grants the application role the minimum permissions NORA requires.
-- The nora_app role must exist before executing this migration.
-- This migration is safe to execute multiple times.

GRANT USAGE ON SCHEMA public TO nora_app;

GRANT SELECT ON auth_users TO nora_app;

-- SELECT is required by INSERT ... RETURNING.
GRANT SELECT, INSERT ON users TO nora_app;
