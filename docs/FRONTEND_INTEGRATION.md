# Frontend integration

The frontend is independent of this backend: it should not rely on HTML pages,
templates, HTMX fragments, or `/static` being served by ClassSwap.

1. Configure the API origin in the frontend deployment and include it explicitly in
   `CORS_ALLOWED_ORIGINS`; wildcard origins are rejected.
2. On application startup, call `GET /auth/csrf` with credentials enabled. Store the
   response `csrf_token` in memory. The returned token must match the CSRF cookie.
3. For `POST`, `PUT`, `PATCH`, and `DELETE`, send cookies, `Origin`, and
   `X-CSRF-Token: <csrf_token>`. A 403 CSRF error requires a new bootstrap request.
4. Login with JSON to `/auth/login`. The JWT is an HttpOnly cookie, so do not expect
   an access token in JSON or attempt to read it from JavaScript. Use `/me` to restore
   client identity.
5. Render schedules from `GET /timetable`. For a Student, do not offer a section
   selector: the API always scopes data to the assigned section.
6. Treat 401 as sign-in required, 403 as denied, 409 as a business conflict, 422 as
   request validation, and 429 using the `Retry-After` response header.

Production cookies require HTTPS and a `__Host-` cookie name. Development HTTP requires
an explicit non-`__Host-` development cookie configuration. Never embed secrets or
database URLs in the frontend.
