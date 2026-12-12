# Backend testing guide

Run tests from the repository root with an isolated test database only. Do not point
`DATABASE_URL` at Supabase or any shared environment.

```powershell
$env:ENV = "test"
$env:DATABASE_URL = "sqlite://"
python -m compileall -q backend
python -m pytest backend/tests --collect-only -vv
python -m pytest backend/tests -v --tb=short
```

The project-local `.codex-test-venv` is suitable for this checkout because the existing
`.venv` references a missing Python 3.11 interpreter. Install direct declared
dependencies from `requirements.in`; the generated lockfile is not currently usable on
the available Python 3.14 runtime.

The suite overrides `get_db` with in-memory SQLite/`StaticPool` fixtures. This verifies
application behaviour without any external database connection. PostgreSQL-specific
Alembic constraint replacement must be reviewed against PostgreSQL SQL before deployment;
do not apply migrations from an automated test run to production.

For a manual CSRF check, call `/auth/csrf`, copy the JSON token to `X-CSRF-Token`, retain
the cookie, supply a same-origin `Origin`, then make an unsafe request. For the login
rate-limit check, clear the in-memory limiter between test cases and submit invalid
credentials until the configured per-IP threshold yields 429.
