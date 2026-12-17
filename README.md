# NORA Backend Boilerplate

Node.js and Fastify based. Think of it as a reusable boilerplate for scalable, modular REST API projects powered by PostgreSQL.

## Overview

NORA is a reusable backend boilerplate designed to provide a consistent foundation for building modular, scalable REST APIs.

The project uses a Modular Monolith architecture, with a clear separation of responsibilities between routes, controllers, services, and repositories.

Its primary database engine is PostgreSQL, accessed through a dedicated connection pool and parameterized SQL queries.

NORA is designed to serve as the backend layer for frontend applications such as VTAV, keeping database access isolated from the client.

## Technology Stack

| Technology          | Purpose                            |
| ------------------- | ---------------------------------- |
| Node.js LTS         | JavaScript runtime                 |
| Fastify 5           | HTTP server and REST API framework |
| JavaScript + JSDoc  | Application development            |
| pnpm                | Package management                 |
| PostgreSQL          | Relational database                |
| pg (node-postgres)  | PostgreSQL connectivity            |
| JSON Schema         | Request validation                 |
| Pino                | Structured logging                 |
| Swagger / OpenAPI   | API documentation                  |
| Node.js Test Runner | Automated testing                  |

## Requirements

Before getting started, make sure you have installed:

- Node.js LTS
- pnpm
- Git
- Access to a PostgreSQL instance (required for database-related stages)

## Installation

Clone the repository:

```bash
git clone https://github.com/MarcoAntonioSanchez/nora-backend-boilerplate.git
cd nora-backend-boilerplate
```

Install dependencies:

```bash
pnpm install --frozen-lockfile
```

Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

Configure the required application, database and authentication variables in `.env` before starting the server.

Never commit `.env` or expose its secrets.

Start the development server:

```bash
pnpm dev
```

The default development server listens on:

```text
http://localhost:3000
```

## Environment Variables

NORA reads its runtime configuration from environment variables.

Copy `.env.example` to `.env` and configure the required values before starting the application.

### Application

| Variable    | Default     | Description                                                                                        |
| ----------- | ----------- | -------------------------------------------------------------------------------------------------- |
| NODE_ENV    | development | Application environment: development, production or test                                           |
| HOST        | 0.0.0.0     | Network interface used by the HTTP server                                                          |
| PORT        | 3000        | HTTP server port                                                                                   |
| TRUST_PROXY | 127.0.0.1   | Comma-separated addresses or CIDR ranges of the proxies and BFFs allowed to send `X-Forwarded-For` |

### PostgreSQL

| Variable    | Default  | Description                                                                                                                               |
| ----------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| DB_HOST     | Required | PostgreSQL hostname or IP address                                                                                                         |
| DB_PORT     | 5432     | PostgreSQL TCP port                                                                                                                       |
| DB_NAME     | Required | Database name                                                                                                                             |
| DB_USER     | Required | Database username                                                                                                                         |
| DB_PASSWORD | Required | Database password                                                                                                                         |
| DB_SSL      | true     | Enables TLS with certificate validation. Use `false` only in local development.                                                           |
| DB_SSL_CA   | Empty    | PEM certificate of the CA that signed the server certificate. Required when it is not publicly trusted. Accepts multiline values or `\n`. |

### Authentication

| Variable           | Default  | Description                           |
| ------------------ | -------- | ------------------------------------- |
| AUTH_USERNAME      | Required | Technical account username            |
| AUTH_PASSWORD_HASH | Required | Argon2id password hash                |
| JWT_SECRET         | Required | Secret used to sign JWT access tokens |
| JWT_EXPIRES_IN     | 15m      | JWT access token expiration time      |

### CORS

CORS only matters when a browser calls NORA directly. Behind a BFF such as VTAV, leave `CORS_ORIGINS` empty.

| Variable     | Default                              | Description                                      |
| ------------ | ------------------------------------ | ------------------------------------------------ |
| CORS_ORIGINS | http://localhost:4321 in development | Comma-separated list of allowed frontend origins |

The application validates these values during startup and rejects invalid configurations.

Production requirements:

- `CORS_ORIGINS` can be empty. Any configured origin must use HTTPS.
- `DB_SSL` must be `true`. The server certificate is always validated.
- Application credentials and secrets must never be committed to the repository.

## Database Setup

Each project uses its own PostgreSQL database and two database roles:

- An owner role, which creates the database objects and applies migrations.
- `nora_app`, the role NORA connects with, limited to the permissions granted by the migrations.

For local development, start PostgreSQL with Docker:

```bash
docker run -d --name nora-postgres -e POSTGRES_PASSWORD=<owner-password> -p 127.0.0.1:5432:5432 postgres:17
docker exec nora-postgres psql -U postgres -c "CREATE ROLE nora_app LOGIN PASSWORD '<app-password>'"
docker exec nora-postgres psql -U postgres -c "CREATE DATABASE nora_dev"
```

Apply the migrations in numeric order. They are safe to execute multiple times:

```bash
cat database/migrations/*.sql | docker exec -i nora-postgres psql -U postgres -d nora_dev -v ON_ERROR_STOP=1
```

Set `DB_PASSWORD` to `<app-password>` in `.env`.

### Tables

| Table   | Purpose                                                                                                  |
| ------- | -------------------------------------------------------------------------------------------------------- |
| `users` | Project accounts that can sign in: username, name, email, Argon2id password hash, role and active status |

Each project adds its own tables with new numbered migrations, and grants `nora_app` only the permissions they need. Never edit a migration that has already been applied.

### Integration Tests

`pnpm test` skips the PostgreSQL integration tests unless `TEST_DATABASE_URL` is configured with an administrator role of a disposable server. The tests create their own database and login role and remove them when they finish:

```bash
TEST_DATABASE_URL=postgres://postgres:<owner-password>@localhost:5432/postgres pnpm test
```

## Available Scripts

| Command             | Description                                              |
| ------------------- | -------------------------------------------------------- |
| `pnpm dev`          | Starts the server in development mode with Node.js watch |
| `pnpm start`        | Starts the server                                        |
| `pnpm lint`         | Checks JavaScript code with ESLint                       |
| `pnpm lint:fix`     | Automatically fixes supported ESLint issues              |
| `pnpm format`       | Formats project files with Prettier                      |
| `pnpm format:check` | Checks formatting without modifying files                |
| `pnpm test`         | Runs the automated test suite with Node.js Test Runner   |

## API Documentation

NORA provides interactive API documentation through Swagger UI.

When the development server is running, access:

| Resource     | URL                                      |
| ------------ | ---------------------------------------- |
| Swagger UI   | http://localhost:3000/documentation      |
| OpenAPI JSON | http://localhost:3000/documentation/json |

Swagger UI and the OpenAPI JSON endpoint are disabled in production.

The API currently exposes the following endpoints:

| Method | Endpoint      | Authentication | Description                                            |
| ------ | ------------- | -------------- | ------------------------------------------------------ |
| GET    | `/health`     | Public         | Checks application and database availability           |
| POST   | `/auth/login` | Public         | Authenticates an account and issues a JWT              |
| POST   | `/users`      | Bearer JWT     | Creates a project account (admin or technical account) |

## Architecture

NORA follows a Modular Monolith architecture.

The intended request flow is:

```text
HTTP Request
    |
    v
Routes
    |
    v
Controllers
    |
    v
Services
    |
    v
Repositories
    |
    v
PostgreSQL
```

Each layer has a specific responsibility:

- **Routes:** Define HTTP endpoints and request schemas.
- **Controllers:** Handle HTTP requests and responses.
- **Services:** Implement application and business logic.
- **Repositories:** Encapsulate database operations and SQL queries.

The application entry point is separated from the HTTP server startup:

- `src/app.js` creates and configures the Fastify application.
- `src/server.js` starts the HTTP listener.
- `src/config/` contains application configuration.

This separation allows the application to be tested independently from the server lifecycle.

## Development Roadmap

NORA development is organized into incremental stages.

Each completed stage receives its own patch release, preserving the project's implementation history.

| Stage | Name             | Version | Scope                                                                                                            |
| ----- | ---------------- | ------- | ---------------------------------------------------------------------------------------------------------------- |
| 01    | Foundation       | v0.0.1  | Project initialization, Fastify, environment configuration, application structure, ESLint and Prettier           |
| 02    | Database         | v0.0.2  | SQL Server connectivity, connection pool, database configuration, error handling and database health checks      |
| 03    | API Architecture | v0.0.3  | Modular structure, routes, controllers, services, repositories, schemas and centralized error handling           |
| 04    | Authentication   | v0.0.4  | Technical user authentication, credentials management, JWT and protected endpoints                               |
| 05    | Security         | v0.0.5  | CORS, rate limiting, secure SQL queries, HTTPS deployment considerations and database permissions                |
| 06    | Integration      | v0.0.6  | SQL Server integration, user creation endpoint, API testing, least-privilege permissions and database validation |
| 07    | Release          | v0.0.7  | Automated tests, documentation, Swagger/OpenAPI, Windows Server deployment and Cloudflare Tunnel                 |
| 08    | PostgreSQL       | v0.0.8  | Migration from SQL Server to PostgreSQL, single users table with admin and user roles, and integration tests     |
| 09    | Container        | v0.0.9  | Container image, configurable trusted proxies, optional CORS, graceful shutdown and dependency updates           |

### Versioning Strategy

- Each completed roadmap stage produces one patch release.
- Every stage must be validated before moving to the next.
- Git tags are preserved as immutable historical references.
- The first functional release, ready to receive requests from VTAV, will be `v0.1.0`.

## Authentication Strategy

NORA validates credentials and issues JWT access tokens. Protected endpoints require a valid token.

There are two account types:

- **Technical account:** configured with `AUTH_USERNAME` and `AUTH_PASSWORD_HASH`. It has no role and creates the first administrator of each project.
- **Individual accounts:** stored in the `users` table, each with one role.

| Account           | Create `user` accounts | Create `admin` accounts |
| ----------------- | ---------------------- | ----------------------- |
| Technical account | Yes                    | Yes                     |
| `admin`           | Yes                    | No                      |
| `user`            | No                     | No                      |

`user` is the default role: a general-purpose role that each project customizes.

### Creating Accounts

Sign in with the technical account and use its token to create the first administrator:

```bash
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"<technical-username>","password":"<technical-password>"}'

curl -X POST http://localhost:3000/users \
  -H "Authorization: Bearer <access-token>" \
  -H "Content-Type: application/json" \
  -d '{"username":"project.admin","name":"Project Admin","email":"admin@example.com","password":"<initial-password>","role":"admin"}'
```

The administrator then signs in and creates the project users with the same endpoint. When `role` is omitted, the account receives `user`. Passwords must contain between 12 and 128 characters.

### Adding Project Roles

1. Add the role to `USER_ROLES` in `src/modules/users/users.roles.js`.
2. Create a new migration that updates the database constraint:

   ```sql
   ALTER TABLE users DROP CONSTRAINT IF EXISTS ck_users_role;
   ALTER TABLE users ADD CONSTRAINT ck_users_role CHECK (role IN ('admin', 'user', 'editor'));
   ```

3. Allow the role in each route that requires it: `app.authorize({ roles: ['admin', 'editor'] })`.

Client applications must not expose permanent credentials or secrets in browser-side JavaScript.

## Security and Infrastructure

The target production environment is Ubuntu Server with Coolify. `v0.0.7` is the last release for Windows Server and Microsoft SQL Server.

### Infrastructure

- NORA runs as a container without a public domain.
- PostgreSQL remains isolated from public Internet access.
- NORA is the application layer responsible for database communication.
- Cloudflare Tunnel provides the external publication path for the API.
- HTTPS is used for external communication.
- Database credentials and application secrets remain outside the repository.

### Application Security

- CORS allows only explicitly configured frontend origins.
- Production CORS origins must use HTTPS.
- CORS does not provide authentication or prevent direct HTTP requests from external tools.
- Global rate limiting restricts clients to 100 requests per 15-minute window, except `/health`.
- Authentication endpoints restrict login attempts to 5 requests per 15-minute window.
- JWT protects endpoints that require authentication.
- Argon2id is used for password verification.
- Request validation uses Fastify JSON Schema.

### Database Security

- PostgreSQL connections use encrypted communication.
- Production requires certificate validation.
- Production database connections must use `DB_SSL=true`, with `DB_SSL_CA` when the CA is not publicly trusted.
- SQL operations must use parameterized queries.
- Database accounts must follow the principle of least privilege.
- PostgreSQL must not be exposed directly to the public Internet.

### Reverse Proxy Considerations

NORA identifies each client by its IP address to apply rate limits. Behind a BFF, every request arrives from the BFF's address, so NORA reads the user IP from `X-Forwarded-For`, but only when the sender is listed in `TRUST_PROXY`.

On a container platform, set `TRUST_PROXY` to the range of the internal network (for example, `10.0.1.0/24`), because container addresses change on every deployment. Any container on that network can then report a client IP, so never publish NORA's port. NORA rejects ranges that cover every address.

### Container Image

The `Dockerfile` runs NORA as a non-root user on port 3000, with a health check on `/health`:

```bash
docker build -t nora .
docker run --env-file .env nora
```

Apply the migrations with the owner role before starting a new version. On `SIGTERM`, NORA finishes the active requests and closes the database pool.

`AUTH_PASSWORD_HASH` contains `$` characters: configure it as a literal value on platforms that interpolate variables, and without quotes in files read by `docker run --env-file`.

## Project Status

**Current milestone:** Stage 09 - Container

**Target version:** `v0.0.9`

**Functional release:** `v0.1.0`

Completed milestones:

- Stage 01 - Foundation (`v0.0.1`)
- Stage 02 - Database (`v0.0.2`)
- Stage 03 - API Architecture (`v0.0.3`)
- Stage 04 - Authentication (`v0.0.4`)
- Stage 05 - Security (`v0.0.5`)
- Stage 06 - Integration (`v0.0.6`)
- Stage 07 - Release (`v0.0.7`)
- Stage 08 - PostgreSQL (`v0.0.8`)

Current implementation:

- Modular Monolith architecture using Fastify.
- PostgreSQL connection pool.
- Technical and individual account authentication using Argon2id.
- JWT access token generation and verification.
- Individual user accounts with `admin` and `user` roles.
- Protected user creation endpoint with PostgreSQL persistence.
- Duplicate username and email detection and conflict handling.
- Explicit CORS origin configuration.
- Global and authentication-specific rate limiting.
- Production database TLS enforcement.
- PostgreSQL least-privilege permissions.
- Centralized HTTP error handling.
- Container image with health check and graceful shutdown.
- OpenAPI 3.0.3 documentation and Swagger UI.
- Documented request and response schemas for all implemented endpoints.
- Automated test suite covering configuration, authentication, users, CORS and rate limiting.

Pending release work:

- Complete README and deployment documentation.
- Validate the Coolify deployment.
- Configure Cloudflare Tunnel.
- Perform production environment validation.
- Complete release checks before preparing `v0.1.0`.
