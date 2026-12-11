# ClassSwap Development Guide

This guide describes how to develop, migrate, seed, and test ClassSwap under the `backend/` and `frontend/` layout. All commands assume your working directory is the repository root.

---

## 1. How to Start the Backend

The FastAPI application entry point is `backend.app.main:app`. Because imports use the `backend.*` namespace, always invoke commands from the repository root.

### Local Uvicorn Server

```powershell
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

- Health check: `GET http://localhost:8000/health` returns `{"status": "ok"}`.
- OpenAPI docs (available when `ENV != "production"`): `http://localhost:8000/docs`.
- Note on `TrustedHostMiddleware`: Ensure the hostname you open (`localhost`, `127.0.0.1`, etc.) is listed in `ALLOWED_HOSTS` inside `.env`.

### Containerized Startup

```powershell
docker compose up --build -d
```

The container `CMD` in `Dockerfile` runs `alembic upgrade head` (when `ENV != "production"`) and then starts:

```sh
uvicorn backend.app.main:app --host 0.0.0.0 --port 8000 --no-server-header --forwarded-allow-ips "${FORWARDED_ALLOW_IPS:-127.0.0.1}"
```

---

## 2. How to Work on the Frontend

ClassSwap uses server-rendered **Jinja2** templates and **HTMX** without a separate JS bundler:

- **Templates:** `frontend/templates/`
  - Shared layout & styles: `frontend/templates/base.html`
  - Auth & security: `login.html`, `reset_password.html`, `two_factor.html`
  - Operations & admin: `dashboard.html`, `timetable.html`, `absence_form.html`, `suggestions.html`, `inbox.html`, `request_result.html`, `reports.html`
  - Error pages: `404.html`, `500.html`
- **Static Assets:** `frontend/static/` (mounted at `/static` by `backend/app/main.py`).
- **Template Loader:** Configured in `backend/app/core/templating.py` (`TEMPLATE_DIRECTORY = Path(__file__).resolve().parents[3] / "frontend" / "templates"`).

### Security Constraints for Templates

- **Content Security Policy (CSP):** `backend/app/main.py` generates a per-request `request.state.csp_nonce`. All `<style>` and `<script>` tags in templates **must** include `nonce="{{ request.state.csp_nonce }}"`.
- **No inline `style=` or `onclick=` attributes:** Enforced by `backend/tests/test_security_config.py`.
- **No unescaped `| safe` filters:** Autoescaping is enabled globally in `backend/app/core/templating.py` and checked by `.semgrep/jinja.yml`.
- **CSRF Protection:** Unsafe requests (`POST`, `PUT`, `PATCH`, `DELETE`) require the `X-CSRF-Token` header matching the `csrf` cookie (automatically attached for HTMX and `fetch` helpers in `frontend/templates/base.html`).

---

## 3. How to Configure PostgreSQL

Database settings are loaded from `.env` via `backend/app/config.py`:

```env
DATABASE_URL=postgresql+psycopg://classswap:classswap@localhost:5432/classswap_demo
POSTGRES_USER=classswap
POSTGRES_PASSWORD=classswap
POSTGRES_DB=classswap_demo
```

- **Docker PostgreSQL 16 (Recommended for local dev):**
  ```powershell
  docker compose up -d db
  ```
  Wait until `docker compose ps` reports `healthy`. If a local PostgreSQL service on the host is already bound to port `5432`, either stop the local service or map a distinct host port so `localhost:5432` reaches the intended database.
- **Production Note:** `Settings` enforces `sslmode=require` in `DATABASE_URL` when `ENV=production` and disables SQLite.

---

## 4. How to Run Migrations

`alembic.ini` sets `script_location = backend/migrations` and `prepend_sys_path = .`.

- Check current migration revision:
  ```powershell
  alembic current
  ```
- Inspect migration history:
  ```powershell
  alembic history
  ```
- Apply all migrations to the configured database:
  ```powershell
  alembic upgrade head
  ```
- Generate a new migration after editing `backend/app/models/entities.py`:
  ```powershell
  alembic revision --autogenerate -m "describe_change"
  ```
  Always review the generated file under `backend/migrations/versions/` before applying it.

---

## 5. How to Seed Development Data

The CSV seeder lives at `backend/scripts/seed.py` and reads CSV files from `seed/` in dependency order (`faculty.csv`, `subjects.csv`, `sections.csv`, `rooms.csv`, `faculty_subjects.csv`, `allocations.csv`, `timetable.csv`, `admin_chain.csv`, `absences.csv`, `substitutions.csv`).

Run against an empty development database:

```powershell
python backend/scripts/seed.py
```

Safety guards built into `seed_database()`:
- Refuses to run when `ENV=production`.
- Refuses to run if any row already exists in `users` (preventing partial or duplicate loads).
- Runs inside a single database transaction.

---

## 6. How to Run Tests

Run the entire test suite from the repository root:

```powershell
python -m pytest backend/tests/ -v
```

Run a specific test module:

```powershell
python -m pytest backend/tests/test_dashboard.py -v
python -m pytest backend/tests/security/test_authorization.py -v
```

### Environment Notes for Tests

- **Python / Dependency Versions:** `requirements.txt` and `requirements-dev.txt` target Python 3.14 (with `pydantic-settings==2.16.3`). Running on older `pydantic-settings` versions (e.g., `2.12.0`) can cause uppercase kwargs passed to `Settings(...)` without `validation_alias` to be ignored.
- **Database Dependency:** Most tests use isolated in-memory SQLite engines via FastAPI `dependency_overrides[get_db]`. `backend/tests/test_rate_limit.py::test_login_has_a_stricter_ip_limit` exercises the `/auth/login` route without overriding `get_db` and therefore expects a reachable database at `DATABASE_URL`.
- **Date-Sensitive Tests:** Absence creation rejects past dates (`date < date.today()`). Tests in `backend/tests/test_absences.py` that use hardcoded calendar dates will return HTTP `422` once those dates are in the past.

---

## 7. How Frontend and Backend Developers Coordinate

1. **Contract & Routes:**
   - HTML page routes live in `backend/app/routes/pages.py`, `dashboard.py`, and `timetable.py`.
   - JSON APIs live in `backend/app/routes/auth.py`, `absence.py`, `substitution.py`, `admin.py`, `dashboard.py`, and `timetable.py`.
   - Keep `templates.TemplateResponse` context keys synchronized with the variables expected by `frontend/templates/*.html`.
2. **HTMX Partials:**
   - Fragment responses (such as `frontend/templates/request_result.html` returned by `POST /requests/{substitution_id}/respond`) must preserve target element IDs (`#request-{{ item.substitution.id }}`) and CSRF headers.
3. **Security & Auth Policies:**
   - Every new route is automatically verified by `backend/tests/security/test_authorization.py`:
     - Routes must either declare an authentication dependency (`get_current_user`, `require_roles`, `require_policy`, `require_acting_admin`) or explicitly set `openapi_extra={"x-auth-policy": "public"}`.
     - Unsafe HTTP routes must depend on `require_csrf`.
4. **Static Assets & CSP:**
   - Place any new CSS, JS, or image files under `frontend/static/` and reference them via `/static/...`.
   - Avoid inline styles/scripts without `nonce="{{ request.state.csp_nonce }}"` so `test_security_config.py` and CSP headers remain intact.
