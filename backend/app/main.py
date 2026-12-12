
import secrets
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import HTMLResponse, JSONResponse, Response
from fastapi.routing import APIRoute
from starlette.middleware.cors import CORSMiddleware
from starlette.middleware.httpsredirect import HTTPSRedirectMiddleware
from starlette.middleware.trustedhost import TrustedHostMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.app.config import settings
from backend.app.core.body_limits import RequestBodyLimitMiddleware
from backend.app.core.csrf import CSRF_COOKIE_NAME
from backend.app.core.observability import configure_logging, request_id_context
from backend.app.core.rate_limit import rate_limit_response
from backend.app.routes.absence import router as absence_router
from backend.app.routes.admin import router as admin_router
from backend.app.routes.auth import router as auth_router
from backend.app.routes.dashboard import router as dashboard_router
from backend.app.routes.timetable import router as timetable_router
from backend.app.routes.substitution import router as substitution_router

configure_logging(settings.log_level)


def api_docs_urls(environment: str) -> dict[str, Any]:
    if environment == "production":
        return {
            "docs_url": None,
            "redoc_url": None,
            "openapi_url": None,
        }

    return {
        "docs_url": None,
        "redoc_url": "/redoc",
        "openapi_url": "/openapi.json",
    }


app = FastAPI(
    title="ClassSwap",
    debug=settings.debug,
    **api_docs_urls(settings.environment),
)


# Custom Swagger documentation with CSP nonce support and CSRF handling
@app.get("/docs", include_in_schema=False)
async def custom_swagger_docs(request: Request):
    nonce = request.state.csp_nonce

    response = get_swagger_ui_html(
        openapi_url=app.openapi_url,
        title=f"{app.title} - Swagger UI",
        swagger_favicon_url=None,
    )

    html = response.body.decode("utf-8")

    csrf_interceptor = """
        requestInterceptor: async (req) => {
            const method = (req.method || "GET").toUpperCase();

            if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
                const csrfResponse = await fetch("/auth/csrf", {
                    method: "GET",
                    credentials: "same-origin"
                });

                if (!csrfResponse.ok) {
                    throw new Error("Unable to obtain CSRF token");
                }

                const csrfData = await csrfResponse.json();

                req.headers = req.headers || {};
                req.headers["X-CSRF-Token"] = csrfData.csrf_token;
                req.credentials = "same-origin";
            }

            return req;
        },
    """

    html = html.replace(
        "SwaggerUIBundle({",
        "SwaggerUIBundle({\n" + csrf_interceptor,
        1,
    )

    html = html.replace(
        "<script>",
        f'<script nonce="{nonce}">',
        1,
    )

    return HTMLResponse(content=html)


allowed_hosts = settings.allowed_host_list or [
    "localhost",
    "127.0.0.1",
    "testserver",
]

if settings.environment == "test" and "testserver" not in allowed_hosts:
    allowed_hosts.append("testserver")


app.add_middleware(RequestBodyLimitMiddleware)

app.add_middleware(
    TrustedHostMiddleware,
    allowed_hosts=allowed_hosts,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token", "X-TOTP-Code"],
    expose_headers=["Retry-After"],
)

if settings.environment == "production":
    app.add_middleware(HTTPSRedirectMiddleware)


# Application routes
app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(timetable_router)
app.include_router(absence_router)
app.include_router(admin_router)
app.include_router(substitution_router)


# Mark documentation routes as public
for route in app.routes:
    if getattr(route, "name", None) in {
        "openapi",
        "swagger_ui_html",
        "swagger_ui_redirect",
        "redoc_html",
    }:
        setattr(route, "auth_policy", "public")

    elif isinstance(route, APIRoute) and route.path in {
        "/docs",
        "/redoc",
        "/openapi.json",
        "/docs/oauth2-redirect",
    }:
        route.openapi_extra = {"x-auth-policy": "public"}


@app.middleware("http")
async def attach_request_id(request: Request, call_next):
    request_id = secrets.token_hex(16)
    request.state.request_id = request_id

    context_token = request_id_context.set(request_id)

    try:
        response = await call_next(request)
    finally:
        request_id_context.reset(context_token)

    response.headers["X-Request-ID"] = request_id

    return response


@app.middleware("http")
async def apply_rate_limits(request: Request, call_next):
    limited_response = rate_limit_response(request)

    if limited_response is not None:
        return limited_response

    return await call_next(request)


@app.middleware("http")
async def set_csrf_cookie(request: Request, call_next):
    response = await call_next(request)

    csrf_cookie_was_set = any(
        header.startswith(CSRF_COOKIE_NAME + "=")
        for header in response.headers.getlist("set-cookie")
    )

    if (
        request.method in {"GET", "HEAD"}
        and CSRF_COOKIE_NAME not in request.cookies
        and not csrf_cookie_was_set
    ):
        response.set_cookie(
            key=CSRF_COOKIE_NAME,
            value=secrets.token_urlsafe(32),
            httponly=False,
            secure=settings.cookie_secure,
            samesite="strict",
            max_age=8 * 60 * 60,
            path="/",
        )

    return response


@app.middleware("http")
async def set_security_headers(request: Request, call_next):
    nonce = secrets.token_urlsafe(18)
    request.state.csp_nonce = nonce

    response = await call_next(request)

    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; "
        f"script-src 'self' 'nonce-{nonce}' https://cdn.jsdelivr.net https://unpkg.com; "
        f"style-src 'self' 'nonce-{nonce}' https://cdn.jsdelivr.net; "
        "img-src 'self' data: https://images.unsplash.com; "
        "font-src 'self' data: https://cdn.jsdelivr.net; "
        "connect-src 'self'; "
        "object-src 'none'; "
        "base-uri 'self'; "
        "form-action 'self'; "
        "frame-ancestors 'none'"
    )

    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = (
        "camera=(), microphone=(), geolocation=()"
    )
    response.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    response.headers["X-Frame-Options"] = "DENY"

    if settings.environment == "production":
        response.headers["Strict-Transport-Security"] = (
            "max-age=31536000; includeSubDomains"
        )

    auth_cookie = settings.auth_cookie_name + "="

    if (
        settings.auth_cookie_name in request.cookies
        or any(
            cookie.startswith(auth_cookie)
            for cookie in response.headers.getlist("set-cookie")
        )
    ):
        response.headers["Cache-Control"] = "no-store"

    if "server" in response.headers:
        del response.headers["server"]

    return response


@app.get("/health", openapi_extra={"x-auth-policy": "public"})
def health_check() -> dict[str, str]:
    return {"status": "ok"}


@app.exception_handler(StarletteHTTPException)
async def http_error_page(
    request: Request,
    exc: StarletteHTTPException,
) -> Response:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "detail": (
                exc.detail
                if isinstance(exc.detail, (str, dict, list))
                else "The request could not be completed."
            )
        },
    )


@app.exception_handler(RequestValidationError)
async def validation_error_page(
    request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    errors = [
        {
            "loc": error.get("loc", ()),
            "msg": error.get("msg", "Invalid value."),
            "type": error.get("type", "validation_error"),
        }
        for error in exc.errors()
    ]

    return JSONResponse(
        status_code=422,
        content={
            "detail": "Some submitted details need attention.",
            "errors": errors,
        },
    )


@app.exception_handler(Exception)
async def unexpected_error_page(
    request: Request,
    exc: Exception,
) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={
            "detail": (
                "Something interrupted this request. "
                "Try again in a moment."
            )
        },
    )
