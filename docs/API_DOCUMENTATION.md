# ClassSwap API

The backend is a JSON REST API. Interactive OpenAPI documentation is available at
`/docs` outside production. All error responses use `{"detail": ...}`; validation
responses also contain an `errors` list.

## Authentication and CSRF

`GET /auth/csrf` is public and returns `{"csrf_token": "..."}` while setting the
matching `__Host-classswap_csrf` cookie. Before every unsafe request, the browser
must send that value in `X-CSRF-Token` and provide a same-origin `Origin` header.

`POST /auth/login` accepts `{"email":"user@example.edu","password":"..."}` and
returns the authenticated user (200), setting the HttpOnly session JWT cookie.
Invalid credentials return 401; throttled clients return 429 with `Retry-After`.
`POST /auth/logout` returns 204 and invalidates the session. Password endpoints are
`POST /auth/change-password`, `POST /auth/password-reset/request`, and
`POST /auth/password-reset/confirm`. TOTP endpoints are under `/auth/totp/*`.

## Core endpoints

| Method | Endpoint | Access | Result |
|---|---|---|---|
| GET | `/health` | Public | `{"status":"ok"}` |
| GET | `/me` | Authenticated | Current user profile |
| GET | `/me/export` | Authenticated | User-owned JSON export |
| GET | `/timetable` | Authenticated | Timetable days and available filters |
| POST | `/timetable/import` | Super Admin | CSV import result |
| GET | `/stats/dashboard` | Faculty, HOD, Super Admin, Dean | Department/college dashboard data |
| GET | `/dashboard` | Same; deprecated alias | Dashboard JSON |
| GET | `/reports` | Dean, authorized HOD/admin | Monthly report JSON |
| GET | `/reports/monthly` | Dean, authorized HOD/admin | Monthly report CSV |
| GET/POST | `/absences/*` | Authenticated; writes exclude Dean/Student | Absence context, creation, suggestions |
| GET/POST/PATCH | `/substitutions/*` | Authenticated; writes exclude Dean/Student | Substitute workflow and inbox |
| GET/POST/PUT/DELETE | `/admin/*`, `/leaves` | Role/policy dependent | Administrative workflows |

`GET /timetable` accepts `date=YYYY-MM-DD`, `section`, and `faculty`. A Student is
forced to their assigned `section_id`; a different `section` produces 403. A student
without a section assignment receives 403. Students cannot use dashboard or reports.
Deans can read college-wide dashboard/report data but all record-changing routes return
403.

Unsafe endpoints require the CSRF header described above. Administrative actions may
also require `X-TOTP-Code` or a valid short-lived MFA cookie.
