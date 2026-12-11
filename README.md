# ClassSwap

ClassSwap is a department timetable and substitute-coordination web application built with **FastAPI**, **SQLAlchemy 2**, **PostgreSQL**, **Alembic**, **Jinja2**, and **HTMX**.

Faculty can record absences for scheduled periods, review ranked eligible substitutes, send cover requests, and accept or decline assignments inline. Administrators can manage the acting-admin chain, record whole-day leave, import weekly CSV timetables, and review monthly coverage reports.

## Project Structure

```text
classSwap/
├── backend/
│   ├── app/
│   │   ├── config.py          # Pydantic settings and production security validators
│   │   ├── database.py        # SQLAlchemy engine, SessionLocal, Base, get_db
│   │   ├── main.py            # FastAPI initialization, middleware, static mount, routers
│   │   ├── core/              # Security, CSRF, TOTP, audit hash chain, rate limits, templating
│   │   ├── models/            # SQLAlchemy ORM models
│   │   ├── routes/            # API and HTML page routers
│   │   ├── schemas/           # Pydantic request/response schemas
│   │   └── services/          # Business logic and scoring/reporting services
│   ├── migrations/            # Alembic environment and versioned migrations
│   ├── scripts/               # Development seed and audit-verification scripts
│   └── tests/                 # Pytest unit, integration, and security regression tests
├── frontend/
│   ├── static/                # Static assets mounted at /static
│   └── templates/             # Jinja2 HTML templates
├── seed/                      # Demo CSV files loaded by backend/scripts/seed.py
├── data/                      # Synthetic data generator and documentation
├── docs/                      # Developer guides
├── alembic.ini                # Points Alembic to backend/migrations
├── Dockerfile                 # Multi-stage Python 3.14 Alpine container build
├── docker-compose.yml         # Local PostgreSQL 16 + web app stack
└── docker-compose.prod.yml    # Hardened production Compose overlay
```

## Quick Start (Docker Compose)

1. Copy `.env.example` to `.env` and set a private `JWT_SECRET_KEY` (at least 32 bytes):
   ```powershell
   Copy-Item .env.example .env
   ```
   For local HTTP development without HTTPS, set `COOKIE_SECURE=false` and `AUTH_COOKIE_NAME=classswap_session` in `.env` if your browser rejects `__Host-` cookies over plain HTTP.
2. Start PostgreSQL and the web application:
   ```powershell
   docker compose up --build -d
   ```
   The web container automatically runs `alembic upgrade head` in non-production environments and starts `uvicorn backend.app.main:app` on port `8000`.
3. Verify the health endpoint:
   ```powershell
   curl http://localhost:8000/health
   ```
4. Seed development data (from repository root, when targeting your configured `DATABASE_URL`):
   ```powershell
   python backend/scripts/seed.py
   ```
5. Open `http://localhost:8000` (redirects to `/login`).

### Demo Accounts

All seeded demo accounts use password `demo123` (and are flagged `must_change_password=True` on first login):

- **Super Admin:** `principal.demo@demo.edu`
- **HOD:** `meera.shenoy@demo.edu`
- **Faculty:** `ravi.kulal@demo.edu`

## Local Development (Without Docker for Backend)

Run all commands from the repository root so the `backend` package resolves cleanly:

1. Install dependencies (Python 3.14 recommended to match `requirements.txt`):
   ```powershell
   python -m pip install -r requirements-dev.txt
   ```
2. Ensure PostgreSQL is running and `DATABASE_URL` in `.env` points to your development database.
3. Run database migrations:
   ```powershell
   alembic upgrade head
   ```
4. Seed demo data:
   ```powershell
   python backend/scripts/seed.py
   ```
5. Start the FastAPI development server:
   ```powershell
   python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
   ```

## Running Tests and Checks

Run the test suite from the repository root:

```powershell
python -m pytest backend/tests/ -v
```

Verify the append-only audit log hash chain against the configured database:

```powershell
python backend/scripts/verify_audit.py
```

For full contributor workflows, see [docs/DEVELOPMENT_GUIDE.md](docs/DEVELOPMENT_GUIDE.md).
